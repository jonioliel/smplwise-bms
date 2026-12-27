# PLACE-DENY-NOTICE-2830 - one notice after the upgrade

Release 2.83. The first start tells the administrators once how many users have a blocked place that now counts by the area of a device too
(`AREA-RULE-2830.md`). Without any such user nothing is sent.

- `services/place_deny_notice.py`: who is counted, and the mark `access.place_deny_told` (not part of a backup). `startup_steps.tell_place_deny` runs it; an
  installation that comes from a release before 2.82 is known by the migrations that this start applied.
- A group of devices with a member in a blocked place counts as well.
- Source `access.place_deny`: to managers, in the inbox alone, no push. It is shown to a system administrator alone (`system.configure`), who
  is also the only one who may see the users. It carries a number and never a name.
- The wording waits for the approval of the owner.

## Tests
`tests/test_place_deny_notice_2830.py`. 7 passed (27.12, workstation). The rest of the suite, and the screens: NOT_RUN.
