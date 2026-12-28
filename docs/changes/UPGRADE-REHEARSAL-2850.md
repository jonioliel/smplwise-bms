# UPGRADE-REHEARSAL-2850 - the upgrade rehearsal knows a backup that holds the shift teams

Found in the rehearsal of 2.83 (28.12.2026). `scripts/upgrade_rehearsal.py` is on `pilot/UPGRADE-REHEARSAL-2820`; no product code changes here.

- The stage `restore`, "into an upgraded installation", adds a shift team after the backup and expects it to stay. That is right for a backup from before 2.82,
  which has no table of the shift. A backup of 2.82.0 or later holds these tables, and a full restore replaces the team: the stage fails and nothing is wrong.
- To do: when the backup holds `shift_teams`, the stage expects the teams and the settings of the shift that the backup holds, and not the ones added after it.
  A backup without the table is expected to leave them, as today.
- To do: the older code also writes bills of electricity and water, a series of bookings with a date that was moved, requests that wait, a block on a floor and a
  shift team, and their rows and sums are compared before the upgrade, after it and after a second start.

Accepted when the rehearsal from 2.81.2 and from 2.82.0 both hold, and when it fails on a restore that loses a team which the backup holds.
