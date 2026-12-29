# HA-CONNECT-HANG-2850 - a connection that is taken and never answered

Release 2.83.1. No migration, no new route, no new text, no screen.

## The fault

`ha_client.ws_session` limited the opening of the connection (15 s), the ping (25 s) and every command (60 s), but not the two waits between them: the first word of
the platform (`auth_required`) and its answer to the sign-in (`auth_ok`). A peer that takes the connection, answers the pings and says nothing held the session forever:

- the sync did not try again, whether it had been connected before or not;
- after a start of the system no error was known, so the health summary had no `ha` item, and the notification about the safety detectors (ALERTS-REACH-2820, section 5) did not
  come. The full health report did say that the sync is disconnected. After a session that had worked, the summary and the notification were right.

Found by reading the code. No installation is known to have had it.

## The change

`HANDSHAKE_WAIT_S` = 30 seconds for each of the two waits. Then the session fails like one that was refused at the opening (`ha_restarting`), and the back-off of the loop applies.
The summary gets its item from that failure, so the 15 minutes of the notification begin with it: after a start, about half a minute later than for a platform that refuses the connection.

Every user of `ws_session` has the limit, not the sync alone. They already handled a `TimeoutError` of the opening.

## Tests

`tests/test_ha_connect_hang_2850.py`, against a WebSocket server on the same machine: both steps, at the first attempt and after a session that worked.
Without the change six of the nine cases fail: no other attempt (4), and nothing in the summary after a start (2). With it all nine pass.
Run on a PC, one file at a time: this file, `test_followups_2406.py`, `test_ha_restart_status.py` and `test_ha_sync_1000.py` passed. NOT_RUN: the rest of the suite.

## Not changed

A connection that the platform closes while the sync is still reading its lists is noticed when the open command reaches its own limit, 60 seconds at the most. Seen in these tests.
