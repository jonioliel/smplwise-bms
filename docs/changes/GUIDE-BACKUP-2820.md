# GUIDE-BACKUP-2820 - the backup guides say one thing

Release: 2.82. Base: `925480bf55`. Text only, Hebrew guides; no code, no screen and no setting changes.

## What was wrong

1. Two guides sent the reader to the add-on options for the recorder's password. Since 0.1.159 (CR-022) the connection is kept encrypted
   inside Arx (Settings, Connections). `smplwise_vms/DOCS.md` already said so in English.
2. `60-backup_HE.md` named the platform backup as the answer to a lost disk; `OPERATOR_GUIDE_HE.md` 20.4 warned against a full restore of it.
   Both are right, each for its own case, and neither said which.
3. No guide said that a new platform installation gives every person a new id, so the restored permissions reach only the person who restores.

## What the guides say now

- `60-backup_HE.md`: where the recorder's connection is kept; 10א, what is set again on a new installation; 10ב, users on a new platform;
  "שים לב", which backup is for what, and that a full platform restore is a last resort and never a way back to an earlier version.
- `80-settings_HE.md`, `smplwise_vms/DOCS_HE.md`: the sentence on the recorder's password.
- `OPERATOR_GUIDE_HE.md` 20.4: a lost disk is named as a case for a full restore, with a link to the guide.

## Not here

- A "the disk is gone" page: not published before a trial restore on an empty machine. The guide says that this was not tried yet.
- `GUIDE_ALL_HE.html` is generated from the pages (`scripts/build_guide.py`) and is stale until it is rebuilt once on the merged tree: three
  other 2.82 rows change the same page.

## Checked

Read against the code at the base: `services/backup.py` (what stays out of an archive, what the acting administrator keeps), `auth.py` (the
first administrator), `config.py` (no recorder password in the options), `system-index.ts` (the name of the screen). A dry three-way merge of
`60-backup_HE.md` with BACKUP-HONEST, BACKUP-SIZE-SMALL and BACKUP-SIZE-SCREEN: no conflict. No restore and no test was run.
