# DOOR-NAMES-AND-STALE-2800 - a door opens over a live connection only; every door has one name everywhere

Written on `pilot/TRAIN-2790` (`ecf2f8d9b`), with `pilot/TRAIN-2800` (`1e7831abee`) merged in. Target release: 2.80. No migration, no new permission, no new route, no new setting.

## The rule

1. **A door opens only over a live WisKey connection, and with Arx's copy of the stations.** One rule in the one door path
   (`open_door`, `routers/access_control_door.py`) for both transports and for every caller: the stations screen, a notification, a
   devices tile, a map or home card, and an automation. Otherwise nothing is signed and nothing is sent, the person reads the same reason
   in both transports, and the audit log has the attempt and its outcome (`not_sent`, with the reason) and where the opening came from. The connection is tried again by itself every
   5 to 60 seconds, and the doors open again with it. The server opens a door also while an announcement plays and the copy of the
   stations waits to be read again.
2. **A call offers only the doors its station can open**, on the home screen as in the call banner (`offeredDoors` in
   `components/incoming-call-logic.ts`). The sentence of the call says only what is offered. A question that is already open stays in its
   place; its "yes" waits while the door cannot be opened.
3. **The doors of a guest invitation are told apart.** A door without a name is "lock N" and its station, the number first; two
   doors of one name get their number, or their station when they are at two stations (`guestDoorLabel` in
   `access-control/door-question.ts`, on the rule of `askedDoor`). The server sends the lock's own name (empty when it has none) and
   lists a station with all its doors or not at all. Two stations that carry the very same name, with one unnamed lock each, still read
   alike: the name of one of them has to be changed.
4. **A numbered door is "מנעול N" ("Lock N")**, the word on the button that opens it, on every screen, in every language, and in the
   texts of the server.
5. **A long name can be read whole.** On "תחנות ודלתות" a card, a row and a door button say the whole name when pointed at, and the
   station's own page shows it whole in its heading, on a phone too.
6. **After a choice in the actions menu of a person the focus stays in the dialog** (`holdFocus` in `components/sw-dialog.ts`). It goes to
   the dialog itself, not to a field, so a phone does not open its keyboard.

## "Lock N": every place that changed

| Place | Before | Now |
|---|---|---|
| Access events: the door of an event | דלת 1 | מנעול 1 |
| Access check ("why did it not open"): the list of doors and the answer | כניסה · דלת 2 | כניסה · מנעול 2 |
| Weekly schedules: a door without a name | דלת 2 | מנעול 2 |
| A person's page: the doors at a station | דלת 1; דלתות 1, 2 | מנעול 1; מנעולים 1, 2 |
| A person's permission at a station | דלתות 1, 2 | מנעולים 1, 2 |
| Updating many people: which doors to add | the field "דלתות", with 1, 2, 1+2 | the field "מנעולים" |
| External access: the request form, the list, the approval | דלת 1 | מנעול 1 |
| Technical settings of a door; the installer's screen | דלת 1 | מנעול 1 |
| The live check of a station; the operations of the intercom | דלת 1 | מנעול 1 |
| Opening windows, emergency openings and their notices: a door without a name (server) | דלת 2 | מנעול 2 |
| The refusal for a number the station does not have (server) | לעמדה אין דלת במספר הזה | לעמדה אין מנעול במספר הזה |

Already "מנעול N" before this change: the stations screen, the call banner, the call on the home screen, the entry center.

The same words in English (Lock), Arabic (قفل) and Russian (Замок) where the string is translated. `unit-door-names-2800` keeps the old
word from coming back in the sources of the screens.

Left as they are, on purpose:

* **"ממסר N" (relay)** in the screens of the installer: the relay map, the mapping of locks, the relay inventory. There it is the physical
  output, and it is not always the door of the same number.
* **"דלת" without a number**: column headings, field labels and sentences ("the door will lock again").
* A name a person gave a lock, or WisKey sent, is shown as it is, also when it is "דלת 1".

## Verification

NOT_RUN yet: written before the runs; this section is completed from their output.

## Registry lines (for the coordinator)

* `management/tasks.json`, new row `DOOR-NAMES-AND-STALE-2800`: epic `ACCESS`, phase `V2`, `owner_role` `fullstack`, `requires_hardware`
  false, `status` `REVIEW`, branch `pilot/DOOR-NAMES-AND-STALE-2800`, base `1e7831abee`. Acceptance: "A door opens only over a live WisKey
  connection and with the copy of the stations, by one rule for both transports and every caller, and a refusal is audited; a call on
  the home screen offers only the doors its station can open; the doors of a guest invitation are told apart; a numbered door is
  'lock N' on every screen; a long station name can be read whole; after a choice in the actions menu of a person the focus stays in the
  dialog."
* `management/test_catalog.json`, new row `AT-DOOR-NAMES-AND-STALE-2800-1` (requirement `R-DOOR-NAMES-AND-STALE-2800-1`): `status` `NOT_RUN`
  as a catalog record, `evidence` `["docs/changes/DOOR-NAMES-AND-STALE-2800.md"]`, test files
  `smplwise_vms/backend/tests/test_door_live_session_2800.py`, `smplwise_vms/backend/tests/test_guest_doors_2800.py`,
  `frontend/tests/unit-door-names-2800.spec.ts`, `frontend/tests/evidence-door-names-2800.spec.ts`.
