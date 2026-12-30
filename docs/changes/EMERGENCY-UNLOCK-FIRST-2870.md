# EMERGENCY-UNLOCK-FIRST-2870 - the open that cancels an emergency lock leaves at once

Owner decision of 2026-12-30: an emergency open that cancels an active emergency lock is not held back by the ten seconds between two starts, nor by the hourly limits
(five of a person, twelve of the installation). Every other start keeps them. The hold, the confirmation, the permission and the audit are as they were.

## What counts as an active lock
The server decides, from its own incidents, inside the write transaction that records the open. Nothing the screen sends and nothing the confirmation says takes part.
The limits are lifted when all of these hold:

- the start is a real `open`, not a drill;
- the newest real incident in effect is a `lock_secure`: being sent, in effect, in effect on some of the doors, or with a release that has not settled yet;
- no open has cancelled that lock before (`superseded_by`);
- the lock holds at least one of the doors this person may open in the chosen scope.

| Case | Result |
|---|---|
| The lock covers a wider place, and the open is for a part of it | at once |
| The lock covers a part, and the open is for a wider place | at once |
| The lock is in another place, with no door in common | the ordinary limits |
| The lock was released, also between the two steps of the open | the ordinary limits |
| A drill of a lock is on | the ordinary limits |
| Two opens at the same moment | the first one cancels the lock; the second is refused (`incident_active` or `rate_limited`) and nothing is sent twice |
| The open failed before it was recorded | nothing was recorded, the lock is still active, the next open is at once |
| The open was recorded and some doors did not answer | the open is the incident in effect: the retry of a door and the release, as before |
| A restart of the server | no change: everything is read from the database |

A lock frees one open. That open is counted, so the next start waits as usual.

## The change
- **`services/door_emergency.py`:** `_cancels_active_lock`, asked only when a limit would refuse. The permission checks after it are the same lines and run for every start.
  `active_incident` now takes the newer of two incidents of the same second: times are kept in whole seconds, and a lock and its open may now share one.
  `pause_windows_for_lock` stops when the lock is no longer in effect, so a cancelled lock does not go on to pause doors after the open.
- **`frontend/src/door-windows/emergency.ts`:** nothing on the screen counted the ten seconds. While a lock was being sent, though, the sheet showed only "sending", for up to
  5 seconds. Now the open button stays there and can be held. The lock button, the place and the drill switch are off until the lock is answered. An answer to the
  lock, or its absence, does not cut a hold of the open and does not take its question away.

No new text, setting, migration or field of the interface.

## Known limits
- The first step (`prepare`) keeps its own limit of ten a minute for a person, also for this open.
- The engine is told to end the lock before the open is sent (CR-039 8.3). If it does not answer, the open waits for the time limit of that call.
- A lock command that has not left yet never leaves after the open. One that is already on its way to a door may still arrive after it: an engine that offers a lock has to
  guarantee that the later open wins. The engine of this build offers no real lock, so today this path runs only against the test engine.

## Release notes
- עברית: פתיחת חירום שמבטלת נעילת חירום פעילה יוצאת מיד, בלי המתנה ובלי תקרה.
- English: An emergency open that cancels an active emergency lock leaves at once, with no wait and no limit.

## Tests
Workstation, mocked data and the test engine only.
- `smplwise_vms/backend/tests/test_emergency_unlock_first_2870.py`: 30 cases pass. On the code before, 19 of them fail; the rest are the starts that keep the limits.
- `frontend/tests/unit-emergency-unlock-first-2870.spec.ts`: 8 cases in each of three sizes (phone, tablet, desktop, set by the spec): 24 pass. On the code before, in the
  phone size, 5 of the 8 fail, all of them while the lock was still being sent.
- 83 more server files that touch the emergency, the doors, the limits or the alerts of an emergency: 81 pass. `test_mfa_stepup_gates_2490.py` and
  `test_gate_always_run.py` have one failure each, about routes and files of 2.86 that the base of this branch did not list yet; both lists are corrected in the 2.86 train.
- 9 more specs of the emergency, the door windows and physical presses: 164 pass. The type check and the lint of the two changed files pass.

NOT RUN: the whole server set, a build, and the page and picture specs on a built application.

## For the register
EMERGENCY-UNLOCK-FIRST-2870. To REVIEW once merged.
