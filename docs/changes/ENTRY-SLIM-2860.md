# ENTRY-SLIM-2860 - the entry chunk sheds the code that only later screens use

2.86 row. Branch `local/ENTRY-SLIM-2860`, base `8a256307fd` (the head of 2.85.0 in its full gate). Not merged, not pushed.

## 1. Why

2.85.0 raised the entry budget once (699,532 B gzip measured, 707,000 B allowed) with the promise that the next version moves code out
of the entry instead of raising it again. 2.86 adds system administrators, passwords and schedules on an area.

## 2. The cause

When a module is used by the entry and also by screens that load later, the bundler puts the whole module in the entry: every export
that any screen uses is kept, also the ones the entry never calls. `api/mapping-engine.ts` is the clearest case: the health chip needs one
count, and the entry carried the rule editor's engine, its texts and its limits. A count by declaration found about 270 KB of raw code
in the entry that nothing in the entry reaches.

## 3. What changed

For each such module, the declarations that the first screen reaches moved, unchanged, to `<module>-entry.ts`. The module itself imports
them from there and exports the same names, so the other screens and the tests did not change. The files of the entry import the small part.

No `import()` was added. So:

- nothing appears later than before in the first screen, and there is no new flash;
- there is no new request that can fail while the first screen is up;
- the rest of a module is now in a chunk that is loaded with the screen that uses it. That screen was loaded on demand before, and its
  failure handling is the one it has (the message with "try again", and the reload of a tab that is still open from before an upgrade).

| modules (all under `frontend/src/`) | what stays in the entry |
|---|---|
| `temperature/model`, `i18n/temperature` | the state and the text of the home card |
| `notices/model`, `i18n/notices` | the state and the text of the home card |
| `api/mapping-engine` | the health count of the chip |
| `api/ha`, `api/devices`, `api/maps`, `api/frigate` | the live socket, the device commands of a tile, the reads of the first screen |
| `api/media-players`, `api/media-screens`, `screens/cast-logic` | the pill that shows and stops a running cast |
| `api/alarm`, `api/readiness`, `api/setup`, `components/device-activity-press` | single reads of the shell |
| `components/notify-logic` | the list of the notification center, without its settings and its detail |
| `generator/gen-logic`, `door-windows/logic` | the state of the home cards and of the emergency sheet |
| `screens/wall-paging`, `screens/area-cam-pages`, `screens/devices-shared` | the page arithmetic and the shared styles of the home screen |

`i18n/xsection` was split as well and put back: the settings screen reads its card's words from it, and that screen has a source budget of its own
(`unit-diag-tabs-2440`). For the same budget the seven calls about the bridge moved from `api/ha.ts` to `api/ha-bridge.ts`, so the settings
screen does not load the rest of `api/ha.ts`. The budget of that screen did not change (379,650 B of 383,000 B).

The two small dictionaries read the same live tables (Hebrew in place, the other languages through the language packs), so a text has one
source.

## 4. Size

| | entry raw | entry gzip | budget (gzip) |
|---|---|---|---|
| 2.85.0 (`8a256307fd`) | 2,382,069 | 699,532 | 707,000 |
| this branch (`54e27b135f`) | **2,185,479** | **629,892** | **637,000** |
| change | -196,590 (-8.3 %) | **-69,640 (-10.0 %)** | -70,000 |

The first row is the measurement of the Linux server, the second a build on the workstation (Windows). The entry is what the first screen waits
for. The home screen then fetches the screens that it warms up, and with them most of what left the entry: everything that is
downloaded within a few seconds of opening goes from 1,404,886 to 1,369,618 B gzip (-2.5 %), in 143 files instead of 130.

The budget in `scripts/gates-baseline.json` went down to the new size plus 1 %.

## 5. The guard

`scripts/lazy-tags-check.mjs` (part of the gate) has a list of modules that the static imports of the entry may not reach. The 22 modules and
`fixtures/demo.ts` are on it now: an entry file that imports the whole module again fails with the path of the import. The remedy is to import
from `<module>-entry.ts`, or to move the missing declaration there.

## 6. Tests

All on the workstation, 29.12 - 30.12.

| check | result |
|---|---|
| `tsc` with `tsconfig.json`, `tsconfig.tests.json`, `tsconfig.scripts.json` | pass |
| `eslint` of the 85 changed files of `src` and `tests` | pass |
| `unused-exports --enforce`, `lazy-tags-check`, `i18n_missing_keys --ratchet`, `design_ratchet`, `count_forms_check` | pass |
| `vite build`, `bundle-budget --dir dist --enforce` | pass |
| the unit specs that name a changed module: 225 files | 2,414 passed, 4 skipped, 2 failed: the two of the next row |
| `unit-diag-tabs-2440` (budget of the settings screen), `unit-i18n-api-2442` (list of kept Hebrew) | fixed in `54e27b135f`; then 65 files again, 609 passed |
| pictures of the build of 2.85.0 against this one, demo data, 1440 and 390 px: 10 screens | same text everywhere, 18 of 20 same to the pixel; the other two (home, wall) differ also between two runs of 2.85.0 |
| a tab that stays open over an upgrade: home is open, every file not fetched yet is gone, then each of the 10 screens is opened | the same text as 2.85.0 in all 20: the reload, or the message with "try again" |
| only the files that left the entry are missing | the home screen opens; its media card says that it did not load, because the demo store (never loaded with a server) needs one of the files; the screens that need them show their load failure |

NOT_RUN: the browser specs (`evidence-*`, `layout-*`, pixel) and the unit specs that open a page; a real server; the full gate.

Eight specs read the source of a split module by its file name. They name the new file now; what they expect did not change.
