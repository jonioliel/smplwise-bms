# EXPORTS-CUT-SILENT-2820 - a file has everything that its filter shows

Base: `pilot/TRIAL-2820` (`a82638b889`). No migration, no new permission.

## 1. The finding

Four files were cut and did not say so, neither in the window nor in the file:

| File | What was in it |
|---|---|
| The file of a resident, the file of an apartment | 2,000 rows of each part, and 1,000 of a part of one resident |
| The log of the actions | the 100, 250 or 500 rows that the screen had read |
| The water alerts | the pages that the screen had read (200 rows at first) |
| The log of the temperatures | 100,000 rows |

The file of a person is the worst of them: it is handed to him as what is kept about him.

## 2. What changes

None of the four has a limit any more, so there is nothing to say in the window or in the file. The number of rows is in the header `X-Export-Rows`.

- **One way to write them** (`services/csv_file.py`): row by row to a spooled file inside the request, 8 MB in memory and the rest on the disk. The number of rows is known, and written to the log, before the first byte
  leaves.
- **The file of a person**: his log is read 500 rows at a time, each part after the last row of the one before, so a row written meanwhile neither repeats one nor hides one. His inquiries, payments and messages are read to
  the end. The limit of 1,000 is gone from the screen too: its total said 1,000 where there were more.
- **The log of the actions**: `GET /audit/export.csv` with the filters of `GET /audit`. The same permission (`audit.read`), the same names closed to the reader, the same columns as before. New: each file is itself a row
  of the log (`audit.export`, with the number of rows and the filter; of a chosen user only that one was chosen).
- **The water alerts**: `GET /infra/water/events.csv` with the filters of `GET /infra/water/events`, only of the meters that the caller may see. A row of the log for each file (`infra.water.events.export`). The columns and the words are the same. The times now have the year, in the zone of the site: the file may hold years.
- **The temperatures**: the limit is gone, and the rows are read as they are written, not all of them first. New: a row of the log for each file (`infra.temperature.events.export`), and the names pass the same check
  against formulas as in the other files (a tab, a line break and the wide signs too).
- **How many** (`csv_file.turn`): a person has one of the last three files written at a time, and ten a minute of all three together. After that 429 `rate_limited`, which the screen shows. The file of a person keeps its
  own limit and its step-up.
- The two screens show the sentence of the server when a file is refused.

## 3. Left as it is

- The rows of the inquiries, payments and messages of one resident (or of one apartment) are in memory while they are put in order: they come from three modules and an apartment joins all its residents. That is as much as
  a person has, not as much as an installation has.
- Every page of these rows on the screen of an apartment reads all the rows of all its residents, 50 at a time: the total and the order need them.
- The screen of the temperatures reads all the rows of its filter for one page, as it did.
- A long file holds one worker thread and one read of the database while it is written. The turn is over when the file is written, not when it was downloaded.
- The temporary file is in the temporary folder of the container. The add-on does not ask for one in memory (no `tmpfs` in `config.yaml`), so it is on the disk. Not checked on an installation.
- The files that say that they are cut, or refuse to be written past a limit (the viewing report, the access grants), stay.

## 4. Tests

- `tests/test_exports_whole_2820.py`: 2,130 rows of a log and 2,130 inquiries of one resident, in his file and in that of his apartment; the order of the screen; 1,340 actions; 1,212 alerts; 100,040 temperatures; the
  number that is written in the log; who is refused; a closed camera is not named; a name that begins like a formula; the eleventh
  file in a minute, and a second one at the same time.
- `tests/unit-exports-whole-2820.spec.ts`: both screens ask for the filter that is on them, save the file of the server and show a refusal.
- Changed: `unit-lows-frontend-2550-settings.spec.ts` checked the cells that the browser wrote. The server writes them, and the same values are checked there.

## 5. What ran

On the workstation, at `a7f24a7776` (26 December): `test_exports_whole_2820.py`, 22 passed.

NOT_RUN: the units, the types, ESLint, the neighbours, and everything on the test server.
