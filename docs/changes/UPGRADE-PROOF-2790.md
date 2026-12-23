# UPGRADE-PROOF-2790: the upgrade from 2.78.0 to 2.79, proven on one rich database

2.79 brings migrations that were written on separate branches. Each was tested by its own branch; this row runs them together, on a database that the
released 2.78.0 made by itself, and then goes back.

| Migration | From | What it does |
| --- | --- | --- |
| `0263_customers.sql` | CUSTOMERS-2790 | four new tables, empty |
| `0264_tenants_unit_types.sql` | UNIT-TYPES-2780 | two new tables, `tenant_units.type_key`; the apartments of a commercial building get the type `unit` |
| `0265_meter_own_time.sql` | METER-SETTINGS-2790 | `energy_meters.stale_after_minutes`, empty |

The version of the program is part of the proof: the copy before an upgrade is written only when the stored version differs. The release commit says
2.79.0 by itself; a tree that does not yet can be given the number (`--new-version`).

METERS-RATIO-2790 (the ratio of a meter that goes on counting) moved to 2.80. The script knows it: when its table is there, the one value it writes in
an old row (`energy_meter_epochs.ratio` of a life that ended before there were ratios) is expected, and the step `used` corrects two ratios.

## The proof is a script

`scripts/upgrade_proof.py --old v2.78.0 --new <ref> --work DIR` exports both releases with `git archive`, and runs each step in a process of its own.
`--old-tree` / `--new-tree` take folders instead. `--new-version 2.79.0` is for a tree whose config still says 2.78.0: the copy before an upgrade is
written when the version changes. It needs no device, no Home Assistant and no recorder, and every name in it is invented.

The database (`seed`, built by the old release's own routes): 107 electricity meters in a tree with 150 days of readings and three days of
measurements, one meter that was replaced, one that was replaced before there were ratios, one calibrated, read by hand, paused, retired and silent for two weeks;
16 electricity and 5 water accounts with five months of bills each: draft, issued, sent, paid, corrected, paid and then corrected, void, and a
correction that waits as a draft; three buildings, one of them commercial, with units, residents, inquiries, messages and payment requests; nine
users, page access choices for three of them and for a role; meter alerts; settings. 1.9 million rows in `energy.db`.

There is no "credited" state in the product: a bill that was paid and then corrected is what stands for it.

## What was checked

The full round ran on 23 December 2026 on the release commit of 2.79.0, `30aaeb8e3`, against 2.78.0 (`e7b0db713`), on the test server. Nothing in the
tree was changed for it: the version is the one the commit says, so the copy before the upgrade takes its real way. Two processes at most ran at a time. 227 checks passed, none failed.

| Step | What was asked | Result |
| --- | --- | --- |
| `first` | the new release starts on the old database | the three migrations take 0.1 s; the copy before them 0.5 to 8 s, by how busy the server was (a small archive: 0.9 MB) |
| | rows and values | every row and every value of every table of the four databases is there; five units of the commercial building got their type |
| `again` | a second start | migrates nothing, changes no row, writes no second copy |
| `serve` | the program itself (`python -m smplwise`), with its workers, twice | answers, no error in the log |
| `routes` | all 922 read routes of 2.78.0 | the same status as in 2.78.0; 474 of them answer 200 on this database; no field is gone |
| | sealed bills | 134 of 134 the same |
| | drafts | 16 of 16 the same |
| | a PDF that was kept | 35 of 35 the same file, byte for byte |
| | a PDF that is drawn at each request | 66 of 66 say the same; laid out as BILL-PAPER-2790 draws it |
| `copy` | the archive the upgrade writes first | written before the migrations, opens, restored by 2.78.0 in three places, stays among 48 archives |
| `cut` | the process killed before and inside each migration, and after the last | seven cuts; each start after a cut ends in the database of an upgrade that was not cut |
| `repair` | a migration that is recorded and its column or tables are missing | the start adds them and fills the rows, once; an ordinary upgrade needs no repair |
| `erased` | two residents, one with an issued bill in his name, erased in 2.79 as they asked; then archives of 2.78.0 and of 2.79 from before that, as merge and as replace | nobody comes back, as a resident or as a customer, also after the next start; the issued bill keeps its sum and its file, and the details of its billing customer stay, by the rule of what is kept. On the train before RESTORE-ERASED-2790 the merge fails here: what they had written came back |
| `floor` | a floor that a customer holds, and one where he has a unit | not deleted, also with `force=true`, and the answer names him. Deleted while the customers are switched off, it stays deleted after a merge of an archive of either release, and nobody is registered in it; an archive as replace brings the floor and the customer back together |
| `backup` | an archive of 2.78.0 into 2.79 on the same and on a new installation, an archive of 2.79 into itself; each as replace and as merge | six of six restored; bills and PDFs as above, no dangling reference |
| `back` | 2.78.0 on the upgraded database | see "Going back" |
| `used` | cards, a unit type and a meter's own time used, then archived, restored, and taken back to 2.78.0 | nothing lost |
| `customers` | cards made and matched, then new bills in 2.78.0 | 31 new bills, no number twice |
| `held` | a reading that is held when the release changes, both ways, four cases | decided as the release that runs decides it |

**A PDF.** The engine writes other bytes on every render, in 2.78.0 against itself too, so only a file that was kept can be compared by its bytes. A
void bill is drawn at each request, with its mark. A bill whose file nobody asked for in 2.78.0 has none; the first request in 2.79 draws it in the
new layout. These are compared by what they say.

## Going back to 2.78.0 (for the installation guide)

2.78.0 has no check that refuses a database from a newer release. It starts, says nothing about it, and every read route answers as before.

| After going back | What happens |
| --- | --- |
| Rows | none is removed; 2.79 starts on the same database again and finds everything |
| Bills and their PDFs | the same, also the ones issued in 2.79 |
| Customer cards, unit types an administrator added, a meter's own time | not shown; the rows stay |
| A name changed on a customer card, a phone the card gave a billing customer | shown, and printed on new bills; issued bills do not change |
| New bills, after cards were made and matched (nobody was replaced) | the same numbers and sums as on an installation that was never upgraded |
| A new customer on a meter that was somebody else's | 2.78 draws the months of the customer before in the chart of the bill; 2.79 leaves them out |
| New bills after a turnover of a customer | NOT checked: 2.78 does not know the days of a turnover |
| A meter whose false high number is still held | 2.78 counts it as energy when it comes again, as it always did; 2.79 does not |
| A floor that a customer holds, deleted in 2.78 | 2.78 does not know the customer and deletes it. When 2.79 starts again he is still registered in it; the stay can be ended on his card. An archive restored in 2.79 ends it by itself |
| A counter that began again, still held | 2.78 goes on from it; the energy up to its first reading is not counted |
| An archive made by 2.79 | refused: "backup schema 265 is newer than this installation (262); update the add-on first" |

**The copy before the upgrade.** The first start of 2.79 writes `backups/auto-pre-upgrade-<date>-<time>.zip` before the first migration. 2.78.0
restores it to a new installation, to its own database and to the upgraded one. After going back 2.78.0 writes a copy of its own, so the one to
choose is the one whose note is "before upgrade 2.78.0 -> 2.79.0". It holds the project and the bills with their files. It does not hold the
quarter-hour readings, the measurements, the audit log or the list of used bill numbers: a restore on the same installation leaves those alone, on a
new installation they are missing. What was entered in 2.79 is not in it. Going back does not need it.

## Findings

None of them blocks the upgrade.

1. **Bill numbers after a restore to a new installation** (in 2.78.0 too): corrected in BILL-NUMBER-RESTORE-2790.
2. **The copy before the upgrade can fail without anybody seeing it.** With no room on the disk the start goes on, the log has one warning, a partial
   `.zip.tmp` stays, and the health page says only that there are no backups. PRE-UPGRADE-COPY-2800.
3. **The cleaning goes by the time of the file.** When five copies of the kind are dated later than the clock (a clock that went back), the copy that
   was just written is the one it deletes. With ordinary times it stays, also with 48 archives there. PRE-UPGRADE-COPY-2800.
4. **A cut between two migrations leaves two copies**: the second start writes one of a database that is half way. The first one is the way back.
5. **A floor deleted in 2.78.0 after going back** leaves the stay of its customer in 2.79 (see "Going back"). Rare, and corrected by hand.

## Not proven here

* A real power cut. The process is killed (`SIGKILL`) before each migration, before its COMMIT and after the last one; a disk that loses what it
  said it wrote is not simulated.
* Home Assistant's own backup of the add-on, and the update through the Supervisor.
* The screens: the read routes are compared, not the browser.
* A migration on a disk that is really full. The error "no space" is given to the writer of the copy only.
* A real site's database. The numbers of time are from the test server under load, not from an installation's box.

## In the repository

* `scripts/upgrade_proof.py`: the proof, for this release and the next ones.
* `smplwise_vms/backend/tests/test_upgrade_cut_2790.py`: one release only, no process: every migration after 0262 cut before it and inside it, and the
  start after that ends in the same schema and rows as an upgrade that was not cut. 6 passed on `30aaeb8e3`.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `UPGRADE-PROOF-2790`:

* `title`: `The upgrade from 2.78.0 to 2.79 on one rich database: first and second start, bills and their PDFs, read routes, backup and restore, going back, a start that was cut`
* `status`: `REVIEW`
* `branch`: `pilot/UPGRADE-PROOF-2790`
* `evidence`: `docs/changes/UPGRADE-PROOF-2790.md`

`management/test_catalog.json`, row `AT-UPGRADE-PROOF-2790-1`:

* title: `An upgrade from the last release that is cut before or inside a migration goes on where it stopped`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_upgrade_cut_2790.py`
