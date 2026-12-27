# PEOPLE-WRITES-OPEN-2830 - writes to people without a clear answer are counted in the health report

Release: 2.83. Base: `a6c5aca472` (2.81.0). No write, retry, route, table, migration, permission or setting changes.

- Health report, module "access", item `people_writes`: how many saves of people were sent to WisKey and never clearly answered, when the
  first of them went out (the installation's time), and how many on each channel. A warning, never the top banner; shown only while there is one.
- `services/people_writes_open.py` reads the two records that exist: `intercom_write_ops` and the lineage of the direct join. A direct write
  has a row in both; it is counted once, as direct (same person, the two rows at most 90 seconds apart).
- A write that went out less than 75 seconds ago (`HOLD_S`) is on its way and is not counted.
- When the direct record cannot be read the line says so. It is never shown as zero.
- Counts and one time only: no person, id or name.
- The fleet report does not show this item, so its overall status does not count it (`LOCAL_ONLY_CHECKS`).
- The log line "startup recovery deferred" names the refusal's code. Only text with the shape of a code is written.

## Limits

- A direct write whose two rows are more than 90 seconds apart is counted twice.
- Nothing here settles a write. On the regular channel a fresh read of the person does; on the direct one an administrator's `resolve` or `close`.

## Tests

`tests/test_people_writes_open_2830.py`. NOT_RUN yet: written on 26.12 while the PC was kept for another release.
