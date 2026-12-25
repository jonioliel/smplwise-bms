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
- **The water alerts**: `GET /infra/water/events.csv` with the filters of `GET /infra/water/events`, only of the meters that the caller may see. A row of the log for each file (`infra.water.events.export`) and 10 a
  minute per user, together with the file of the usage. The columns and the words are the same. The times now have the year, in the zone of the site: the file may hold years.
- **The temperatures**: the limit is gone, the rest of the file is as it was.
- The two screens show the sentence of the server when a file is refused.

## 3. Left as it is

- The rows of the inquiries, payments and messages of one resident (or of one apartment) are in memory while they are put in order: they come from three modules and an apartment joins all its residents. That is as much as
  a person has, not as much as an installation has.
- The rows of the temperatures are read at once, as they were, and written one by one.
- The files that say that they are cut, or refuse to be written past a limit (the viewing report, the access grants), stay.

## 4. Tests

- `tests/test_exports_whole_2820.py`: 2,130 rows of a log and 2,130 inquiries of one resident, in his file and in that of his apartment; the order of the screen; 1,340 actions; 1,212 alerts; 100,040 temperatures; the
  number that is written in the log; who is refused; a closed camera is not named; a name that begins like a formula.
- `tests/unit-exports-whole-2820.spec.ts`: both screens ask for the filter that is on them, save the file of the server and show a refusal.
- Changed: `unit-lows-frontend-2550-settings.spec.ts` checked the cells that the browser wrote. The server writes them, and the same values are checked there.

## 5. What ran

NOT_RUN yet.
