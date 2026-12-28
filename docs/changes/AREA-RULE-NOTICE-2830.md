# AREA-RULE-NOTICE-2830 - one notice after the upgrade

Not part of a train yet: the wording waits for the approval of the owner.

The first start tells the administrators once how many users the mark on the map opens devices to (`AREA-RULE-2830.md`: by default the mark decides
over the area), and how many devices these are. Without any such user nothing is sent.

- `services/area_rule_notice.py`: who and what is counted, and the mark `access.area_rule_told` (not part of a backup). `startup_steps.tell_area_rule` runs it,
  after `tell_place_deny`. The two never count the same thing: that one says what an area takes, this one what a mark opens.
- Counted only while the mapping of several buildings counts and the setting is "map". Intercom doors are counted for every kind of holder and by the
  one door rule; other devices for a holder of the whole installation, because whoever holds single places had them by the mark before.
- An installation that comes from a release before 2.82 is known by the migrations that this start applied; there only the doors are new.
- A group of devices counts when the mark of its member opens it. A scene, a script and an automation are not counted.
- Source `access.area_rule`: to managers, in the inbox alone, no push, with a link to the setting. It is shown to a system administrator alone
  (`system.configure`). It carries two numbers and never a name.

## Tests
`tests/test_area_rule_notice_2830.py`. 9 passed (28.12, workstation). The rest of the suite, and the screens: NOT_RUN.
