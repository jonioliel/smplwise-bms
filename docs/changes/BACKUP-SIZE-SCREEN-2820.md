# BACKUP-SIZE-SCREEN-2820 - a backup of any size goes up in parts

Base: `pilot/BACKUP-SIZE-SMALL-2820` (merged here), which stands alone: the sizes, the limit told before sending and "no free space". This
branch adds the upload in parts, and needs `pilot/BACKUP-UPLOAD-PARTS-2820` of the server. No migration, no new permission, no new setting.
It boards 2.82 only when it is green and its review is closed; if not, the small branch boards without it.

## 1. The finding

After the small part a person knows that a file over 200 MB cannot be uploaded. A file that was downloaded, and has no copy off the machine,
still cannot be brought to a new computer.

## 2. What changes

- **An upload goes up in parts** (`frontend/src/api/backup-upload.ts`). The row shows how much is up, the rest of the page stays usable,
  and "cancel" removes the file from the server. A part without an answer is asked about and sent again (after 1, 3, 10 and 30 seconds).
  When the connection stays away the row says so, and "continue" goes on from what the server kept. The running upload is kept outside
  the screen, so leaving the page and coming back shows it. A reload of the browser ends it.
- At the end the server reads the whole file once and checks it. Meanwhile the row says so and offers no cancel; the state of the upload is
  asked every three seconds, however long it takes. A file that was turned down while the connection was away is told as refused
  only when it was seen being checked. An upload that is gone in any other way (kept for more than 24 hours, or its backup was deleted) is told as gone, and the list is read again.
- A confirmation (step-up) that ran out in the middle and was not typed again stops the upload, the reason is shown, and "continue" goes on from there.
- With the limit of 64 GB a backup that is marked in the list will be rare.
- A server that does not name the size of a part: one request, as in the small branch.

## 3. Left as it is

- A computer with a version older than 2.82 still takes 200 MB at most. The guide says to install 2.82 first.

## 4. What ran

NOT_RUN yet: `unit-backup-upload-2820.spec.ts`, `unit-backup-size-2820.spec.ts`, `backup-size-2820.spec.ts`, `backup-upload-parts-2820.spec.ts` (desktop, phone), the types and the lint, the existing specs of the
page (`offbox-backup-ui`, `unit-lows-frontend-2550-settings`, `evidence-diagnostics-defects`).
