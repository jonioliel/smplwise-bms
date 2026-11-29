# FIX-CORE3-2571 - third deep review, core / data / release (CD3-11 .. CD3-18)

Base: release/2570-train (831da0898). Source: docs/review/DEEP-REVIEW-2571-CORE-DATA-RELEASE.md (origin/review/DEEP3-2571-CORE-DATA-RELEASE).

| id | finding at the base | change |
|---|---|---|
| CD3-11 (medium) | the connect snapshot job (slow path) that raised on the state worker was lost; the session stayed "connected" and fresh | `ha_sync.apply_connect_snapshot` re-submits ONCE (`SNAPSHOT_ATTEMPTS = 2`, no loop); `STATE.snapshot_pending` / `snapshot_error` stay set when the second try fails and are reported: HA sync check -> `warn` + text, `meta.state_feed.snapshot_pending` / `snapshot_error`, a top-bar summary item `ha_snapshot` (he + en texts) |
| CD3-12 | `_record` left the live set before the outcome was written; the orphan sweep could fail a mail just sent | for final statuses the ids leave `_LIVE` after `record_outcome` (try/finally) |
| CD3-13 | `_job_failed` of a digest released rows already owned by a live retry `MailJob` | `DigestJob.ids` drops the ids of an address once its job ran (settled or handed to its retry job) |
| CD3-14 | host resolved twice (rebinding), lookup outside the deadline, `::ffff:127.0.0.1` passed, refusal shown as "invalid message" | `vetted_address`: ONE lookup on a helper thread inside the deadline (timeout -> `timeout`), mapped IPv4 unwrapped, connection pinned to the vetted address (`_PinnedSMTP[_SSL]`; TLS name check and EHLO keep the host name), own class `host_refused` (+ test-endpoint text) |
| CD3-15 | report switch off: planned rows stayed queued; switching on later sent the old month | `_still_wanted(..., report_off)` settles them `skipped / report_off` |
| CD3-16 | digest to several addresses needed an (almost) empty window all-or-nothing | one slot per address, taken address by address; addresses without a slot wait (original hold time kept) |
| CD3-17 | Ctrl+C / timeout during an alias PATCH reported `not_attempted` / `failed`; `HTTPException` aborted without report | in-flight row is `unknown`, timeout / reset / broken exchange is `unknown`, refused connection / no DNS stays `failed`, `http.client.HTTPException` is a row; the warning and report count `unknown` |
| CD3-18 | rewinds of a compressed outer archive counted against the walk cap again | `_Budget.unpack(n, rewind)`: first-time bytes keep `walk_cap`; re-decompressed bytes have their own cap `REWIND_FACTOR (4) x walk_cap` |

Other low findings in the area: none left open and non-gate / non-automation in the review (CD3-19.. belong to the automation row, the gate engine to FIX-GATE3-2571).

Existing tests adjusted for the intended new behaviour: `test_notify_email.py` (refusal kind `host_refused`; `test_the_rate_limit_counts_mails_not_notifications`: the one free slot now carries a digest to one address, 3 mails, not 2), `test_migrate_legacy.py` (the request in flight at Ctrl+C is `unknown`).
New tests: `smplwise_vms/backend/tests/test_fix_core3_2571.py` (14 tests).

## Tests (PC, main checkout venv `.venv\Scripts\python.exe`, `PYTHONUTF8=1`, one process at a time)
- New file `test_fix_core3_2571.py` on the base sources (831da0898): 14 failed, 0 passed. On the branch: 14 passed.
- `test_migrate_legacy.py` on the branch: 7 passed.
- `test_notify_email.py` on the branch: 54 passed, 1 failed (`test_the_rate_limit_counts_mails_not_notifications`, the intended CD3-16 change above); after adjusting it, `-k rate_limit`: 4 passed.
- py_compile of all changed files, ruff on the new test: clean.
- Runner job (neighbour groups: fix_core_data_2570, insight215_slice3, legacy_import, core10 / reconcile, health, ha_sync_1000, recipient_lang) stays queued behind slot B (`~/work/p2571_core3_out/`): NOT_RUN so far.
- Frontend: no code in frontend/src shows the mail failure kind (the backend maps it, `EMAIL_TEST_MESSAGES`, which now has `host_refused` in Hebrew); nothing to add.
