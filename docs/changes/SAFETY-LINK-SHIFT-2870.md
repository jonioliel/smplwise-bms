# SAFETY-LINK-SHIFT-2870 - "no connection to the safety detectors" reaches the shift

Status: DRAFT. Target: 2.87. Owner decision of 30.12 (question 4, option A), with the wording of the question page.

## What it does
- The alert has a source of its own, `sensor.link_lost` (critical, after 15 minutes, told in quiet hours). It was a rise of `system.health`.
- Settings > Notifications has a row for it with three targets: the system administrators, whoever is on shift, and people chosen by name. At least one stays chosen.
  The default is the first two.
- **Which team.** The team of the whole installation. Where there is none, every team of a building that has a safety detector. A detector whose building is not known
  counts for every building.
- **Nobody on shift in the team of the installation:** the teams of those buildings that have somebody on shift are added, also while the alert is open. When
  nobody is on shift anywhere, the backup is told at once, and then the manager of the team (the ordinary steps of an alert of the shift).
- The administrators are told at the same time, as before. A person who belongs to two teams, or is on shift and an administrator, is told once.
- When only the shift is chosen and there is none, or everybody chosen by name was disabled, the administrators get it.
- The text names no detector and no place. Whoever is told can take it ("I am handling it").
- Its row says that it rings at night too only while the row is on.
- While it is open, the notice "disconnected" of the system's faults is not told beside it.

## What did not change
- The safety alerts of the phone app stay off by default, and so does the app channel of this row.
- On an update the row takes from the row of system faults: on or off, the channels, and people who were chosen by name.
- No migration. An alert that was open during the update ends as it began.

## Checks
`tests/test_safety_link_2870.py`, `tests/test_alerts_night_2820.py`, `frontend/tests/unit-safety-link-2870.spec.ts`.
