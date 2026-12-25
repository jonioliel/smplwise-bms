# OFFBOX-OWN-COPIES-2820 - an installation keeps to its own copies outside the computer

Target: 2.82, on top of BACKUP-HONEST-2820.

## 1. Each installation removes only its own copies

Before: the retention of a target counted every copy at the destination. Two installations that send to one folder shared the
numbers, so each removed copies of the other.

- The name of a copy carries a mark: `<archive>-arx<12 hex>[-without-...].zip.swxb`. The mark is a hash of the installation's id
  (`installation_id`, which no backup carries and no restore changes), never the id itself.
- `RetentionPolicy.plan(names, owner)` counts and deletes the copies with that mark alone, including the rule "the newest copy with the
  measurements stays". Copies from before the mark (`unmarked`) and copies of another installation (`others`) are never deleted
  automatically. The run keeps the two counts (`detail.plan`), and the target's card shows them with a sentence each.
- The restore drill opens the newest copy of this installation; with none, the newest of all, as before.
- The list of copies (`GET /backups/offbox/targets/{id}/copies`) adds `owner`: `this`, `other`, `unknown`. The restore dialog writes
  "from another installation or the previous computer" beside such a copy. It offers five at most, this installation's first with the
  newest of them chosen in advance; the last place is kept for another installation's newest, for a computer that was replaced.
- The sentences on the card are counted at an upload, and say so.
- **After the upgrade the older copies stay at the target until a person deletes them there.** Their names do not say which installation
  sent them, so deleting them automatically could delete the copies of another site. They take space, and the retention does not count them.
  After a computer was replaced, the copies of the previous one stay too.

A full copy of the whole computer (a cloned disk) has the same id, and so the same mark: two such
computers that send to one folder still remove copies of each other. This is not detected. A folder of its own for every site avoids it.

## 2. The key of the copies is held outside the computer too

- The health report has an orange line, `offbox_key`, while a target exists and the key IN USE was never exported - also after the key was
  replaced. In the report only: not in the summary, so never the top banner. Its button opens Backup and restore. A keyring file that
  does not read has its own sentence.
- Readiness: an off-box copy whose key is on this computer alone does not count, and the fact says why.
- The note on a Google Drive target looks at the key in use; an older exported key no longer hides it.

## 3. First run

A restore does not carry the installation's first-run mark.

## 4. What ran

NOT_RUN so far, on the PC and on the runner: `tests/test_offbox_own_copies_2820.py` (before and after the change),
`frontend/tests/offbox-own-copies-2820.spec.ts`, the existing backup, off-box, readiness and health tests.
