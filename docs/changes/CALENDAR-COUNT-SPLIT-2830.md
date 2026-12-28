# CALENDAR-COUNT-SPLIT-2830 - a series that is split goes on counting its dates

Target 2.83. Server only, no database change, no new text. Builds on CALENDAR-ROOM-MOVE-2830.

A series with a fixed number of dates that was edited from a date on gave the new series the full number again, so dates that nobody had asked for were
added at its end. An edit that changes no time compares nothing (every date is one the series already has), so they were confirmed as they were.

- "This and following" gives the new series the dates that were left. Every date of the rule before the split was one of them, also one that was taken
  out, moved by itself or skipped as a holiday: the number counts what the rule makes, not what still stands (as RFC 5545 counts).
- A number that the user changed holds, counted from the date of the split. The same number sent again is not a change.
- What is compared is what is stored. The proposed series was built from the first date of the old one unless a new start was sent, so a rule that was
  changed was compared on other dates than those that were stored. It is built from the date of the split now, before the check.
- A date that was taken out of the series stays out of the new one, also at new hours. A change of time still compares it, and a date that was moved
  at the hour it left, as before: such an edit can be refused for a date that the series does not hold.
- A new end alone is the end of each date. It is read against the first date, as before, or against the date of the split when it is past it.

Tests, written before the change: `tests/test_calendar_count_split_2830.py`.

Status: on aa08112412 the server ran seven calendar files, all green (count_split, room_move, displace_guard, displace_scope, date_rooms, recurrence, engine);
on ef999bf271 13 cases of the new file failed and 4 passed. The cases on the date itself were added afterwards and check what was already so: NOT_RUN.
