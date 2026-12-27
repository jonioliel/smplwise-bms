# COMMITTEE-WORDS-2820 - a message sent by a committee member

- The sender the residents read ("committee" or "management") follows the roles of the person in that building. The management
  counts while a page of the management is open to the person: a manager who is also a committee member and has no such page writes as the
  committee. The sender is stored with the
  message when it is sent: messages that were already sent keep their sender. No migration.
- While `messages.urgent_by` is `management_and_committee`, a committee member marks a message urgent where a committee role of that
  building has the page of the messages. A holder of `tenants.messages.urgent` marks it by that permission.

| Check | Result |
|---|---|
| `tests/test_committee_words_2820.py` | 13 passed (workstation, 26 December, on `7689dbf6c6` with this fix of the test) |
| `tests/test_residents_page_2811.py`, `tests/test_tenants_*.py` | NOT_RUN |
| `tests/test_page_routes_2770.py`, `tests/test_page_access_*.py` | NOT_RUN |
