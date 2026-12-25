# BACKUP-NOT-INCLUDED-2820 - a backup says what it does not have, and the pictures travel

Target 2.82. No migration, no new permission, no setting. In the order of the backup branches: after OFFBOX-OWN-COPIES-2820.

## 1. The finding

A project backup is a list of tables. What is not on the list was missing in silence: a restore on a new computer succeeded, and only later
somebody looked for the service requests, the calendars or the scenarios. The rows of investigation cases, residents' inquiries, sites and
buildings were carried, but their pictures were not, so they came back pointing at nothing.

## 2. What changes

- **Every table is accounted for.** `services/backup_left_out.py` names each of the 370 tables a backup does not carry, once: what a person
  would look for (24 topics, with the full meter readings), what is set up again (5 topics), or the product's own work (caches, queues,
  counters). `tests/test_backup_left_out_2820.py` fails when a migration adds a table that is neither carried nor named.
- **It is said in four places**: on the backup page (one line that opens to the list), in the restore dialog, after a restore (a copy off the
  machine too), and in the archive - `not_included` in the manifest and `not-included.txt` in Hebrew and English. Only what has rows on
  this installation is named; the connections are always named. A row that Arx writes by itself (the usual departments, a policy, where a module
  stands: `NO_SIGN`) does not say that something is missing.
- **An archive that was made before this** does not say what it lacks. The restore dialog says so and shows the whole list.
- **The pictures** of case items, residents' inquiries, sites and buildings are carried and restored. A file under those folders that does not start
  as a JPEG is not written and is counted in `files_skipped`. A merge does not write over the picture of a row that is already here;
  it brings back only one whose file is gone. A row that is new here does not write over the picture of another row. They are stored in the archive as they are: a JPEG does not get smaller.
- **The restore drill** compares the kept settings before and after. Since RESTORE-SAFE-2820 every restore writes its own id
  (`backup.restore.done`), so every drill failed; that key is left out of the comparison.
- The guides: what does not come back, and what is set up again on a new computer.

## 3. Wire

`not_included`: `string[] | null` on a backup and on the answer of a restore (null: the archive does not say), `string[]` on the list (a
backup made now). The generated types are updated.

## 4. Left as it is

- The files of an imported case stay out, as before: the package is imported again.
- What is carried, apart from the pictures. A full copy of the databases is planned for 2.83.

### For the release notes

- A backup grows by the pictures, and so do the 7 daily and the 5 pre-upgrade copies. The checks of free space (BACKUP-SIZE-2820) count them. A
  site with many pictures reaches the size limit of an upload sooner; the page says so beside the backup.
- The pictures of residents' inquiries and of investigation cases are now in the backups too, in the copies off the machine as well. They stay in
  older copies until those copies are deleted, also after the resident was erased. A restore of such a copy erases that resident again, with the
  pictures. Whoever downloads a backup keeps it where such pictures may be kept.

## 5. What ran

On the workstation (Windows, Python 3.12): `tests/test_backup_left_out_2820.py`, 10 passed, on the tree of this commit without the documents.

NOT_RUN: `backup-left-out-2820.spec.ts` (desktop, phone, wide), `offbox-backup-ui.spec.ts`, the types and the lint, and the existing tests this
touches: `test_backup.py`, `test_backup_honest_2820.py`, `test_backup_size_2820.py`, `test_restore_safe_2820.py`, `test_offbox_own_copies_2820.py`,
`test_offbox_restore.py`, `test_backend_safety_2435.py`, `test_path_confine_2438.py`, `test_cr022_security_review.py`, `test_tickets_s4_wiring.py`,
`test_cases.py`, `test_tenants_inquiries_2690.py`, `test_tenants_privacy_2690.py`, the `test_wire_*` consumption tests, and the unit specs of the
texts (`unit-i18n-en-ratchet-2490`, `unit-i18n-arru-completeness-2550`).
