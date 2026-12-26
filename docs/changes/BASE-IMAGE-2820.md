# BASE-IMAGE-2820 - the add-on on CPython 3.14 / Alpine 3.24, as a version of its own

Continues `BASE-IMAGE-2810` (`docs/changes/BASE-IMAGE-2810.md` holds the reading of the source, the pins, the run on the test server and what to do with a red part; every
section number below is of that note). Branch `pilot/BASE-IMAGE-2820` = `pilot/BASE-IMAGE-2810` (406b650faf) with the trial tree of 2.81 (52c6accc8d) merged in, without a conflict.
No migration, no change of a Python package version. Product code: one pattern in `services/presence_values.py` (below).

**Decided on 25.12.2026 by the lead: this row leaves 2.82 and goes out as a version of its own, with nothing else in it.** Everything here is prepared; no image is built and nothing of it is run before
2.81 was checked and published.

## The five conditions of its release

| # | Condition | How | State |
|---|---|---|---|
| 1 | the whole backend suite on the new base | `backend_suite_in_image.sh`, 48 parts (section 4) | NOT_RUN |
| 2 | back to the previous base on a copy of a database of a real site's size, all of it invented | `base_image_site.py`, steps `seed` to `back` | NOT_RUN |
| 3 | memory and start against the old base, with a limit that fails | `base_image_site.py`, step `cost` | NOT_RUN |
| 4 | a build for aarch64 | `base_image_arm64.sh` | NOT_RUN, and will not run now: the emulation is not installed on the test server (lead, 25.12) |
| 5 | a day on the lab installation | [the plan](../operations/BASE_IMAGE_LAB_DAY.md) | planning approved by the owner on 25.12; the installation is not approved, nothing was touched |

Beside them `base_image_compare.sh` still reads the size, the start on an empty folder and the API document of both bases.

## A trap when this row is merged: it was reverted once

The trial tree of 2.82 merged this row and took it out again with a revert (`4f4d5f5810`). In a tree with that revert a plain `git merge` of this branch reports one small conflict in a script and
leaves the add-on **on 3.12 / Alpine 3.22**: every test would then pass on the old base. `release_check.py` does not see it, because the base and the lock agree with each other.
The branch of the version is therefore made like this (tried on 25.12 on the trial tree of 2.82, 5b2fb5d518, and on the train of 2.81, f2a8a6a7ca; both came out clean and on the new base):

1. from the finished release, take back the revert when it is in the history (`git revert 4f4d5f5810`);
2. merge `pilot/BASE-IMAGE-2820`;
3. check that `Dockerfile`, `build.yaml` and `scripts/lock_python.py` name `3.14-alpine3.24` and `3.14`, and that every file of the row is there.

The scripts `base-2820-branch.sh` (makes the branch) and the part `setup` of `base-2820.sh` (refuses another base) do this check.

## The comparison on a full database (new)

`scripts/addon_image/base_image_site.py`, called at the end of `base_image_compare.sh`. The release is the same on both sides, only the base differs, so every answer has to be the same.

- **The database**: the invented installation of `scripts/upgrade_proof.py` (that file comes unchanged from `pilot/UPGRADE-PROOF-2790`, 9a5c55d879; if that branch is merged first there is nothing to
  resolve): 107 electricity meters with 150 days of readings, water, bills in every state with their files, residents, units, users. Over it 90 days of measurements every five minutes, which is what a
  site keeps, and 200,000 lines of the log.
- **The way back**: the new base starts on it and no row changes; it issues the waiting bills, takes readings and opens a ticket. The old base starts on that: every row of every table with its values,
  `integrity_check`, no dangling reference, and the same answer for every bill, every kept file byte for byte, the meters and the ticket. Then the old base writes, and the new one reads that.
- **The cost**: five starts of the program itself on each base, in turns. Compared is the middle one of each: seconds to `/healthz`, memory at rest, the most memory while bills are drawn, and the memory
  of a video export's ffmpeg on an invented recording. **More than 15% memory, or more than 20% (and more than a second) start time, fails**, and so does a value that was not measured.

It can also compare two interpreters without a container (`--old-python`, `--new-python`); against itself this shows that the tool works, and the part `tools` of the run does it first.

## What 3.13 and 3.14 change, against our code (25.12)

Read: "What's New" of 3.13 and 3.14 (removed, changed, porting, the notes of 3.14.1 to 3.14.12). Compared: 1,474 files of the product, 1,690 of the tests, 119 scripts, by the source; and about 70 short
calls run on both 3.12.10 and 3.14.10 on the workstation, answer against answer.

| What changed | Our code |
|---|---|
| **`fromisoformat()` takes hour 24** ("24:00" is the next midnight); 3.12 refused it. Not in "What's New", found by running both | One place kept the text as it was sent and relied on the refusal: `last_seen` of a phone in the strict check of values. **Fixed**: the pattern itself stops at 23:59:59. The hour of a tenants' turnover passes such a pattern already. The other readers turn the text into an instant at once, so 24:00 is the right midnight there and no longer a refusal |
| names of answers 413, 414, 416 and 422 ("Unprocessable Content") | nothing in the server or the screens compares them; the screens go by the number |
| texts of `json`, `argparse`, unpacking and unhashable errors | nothing compares them. The product compares only SQLite's texts ("no such table" and the like): 18 statements on 3.49 and 3.54 gave the same answers and errors |
| certificates: a stricter check by default | every connection to a device or to the local system is pinned or unverified by its own setting; the rest go to public servers. The test mail server's certificate passes on 3.14 |
| `WEBP` and `WOFF2` have a known type | a font of the interface gets `font/woff2`; no test reads it |
| removed modules and names, `get_event_loop()`, start method of processes, `tar` filter, named SQL values with a sequence, `return` in `finally`, more than one path in `relative_to()`, `urlopen(cafile=)`, `partial` as a class attribute, private fields of `Thread` | no use in the product, the tests or the scripts |
| time zones, rounding, `Decimal`, `strftime`, seeded `random`, mail encoding, private addresses | the same answers |

The first and the seventh line are now part of `test_python314_ready_2810.py`, so a later change cannot bring them back.
What this cannot see: a package's own behaviour on 3.14, timing, and musl. That is what the run is for.

## What was checked on the merged tree

| Check | Where | Result |
|---|---|---|
| the Python files that changed since 2.80 (3970af4e3d): 230, of them 120 of the product, compiled with CPython 3.14.9, a warning counts as an error | workstation | no finding |
| a text search in the 120 product files for `get_event_loop`, `tarfile`, `multiprocessing`, process pools, `sqlite3.version`, `utcfromtimestamp`, own certificate authorities, and models without the postponed annotations | workstation | nothing |
| `requirements.txt` and `constraints.txt` between 2.80 and the trial tree | git | unchanged, so section 3 (49 of 49 pins) holds |
| `test_python314_ready_2810`, `test_route_cache`, `test_python_constraints_2407`, `test_supervisor_build_check`, on 3.12 | workstation | passed |
| `test_python314_ready_2810` with the new rules and the pattern of `last_seen`, on 3.12 | workstation | 40 passed. The old pattern took 24:00, so the new case fails without the fix |
| `last_seen` of 24:00:00 on CPython 3.14.10 itself, the module alone | workstation | accepted before the fix, refused after it |
| `test_presence_contract_v22` after the fix, on 3.12, on the row merged with the train of 2.81.1 (5ae1e35908) | workstation | 63 passed |
| `test_gate_trust_2570` on 3.12 | workstation, Windows | 3 failed: two call `os.killpg`, which Windows has not; the third is not explained. To be read on Linux |
| `test_base_image_media_2750`, `test_base_image_recorder_auth_2750`, on 3.12, on the row merged with 2.81.0 | workstation | 2 passed and 2 skipped by the file itself; 2 passed |
| the merge with the released 2.81.1 (`release/2811-all`), in memory only | git | no conflict, on the new base; the Python files are the same as in the train above |
| 1,595 Python files of the row merged with 2.81.0, and the 8 that 2.81.1 changed, compiled with CPython 3.14.10, a warning counts as an error | workstation | no finding |
| `test_base_image_site_2820` (the limits really fail), on 3.12 | workstation | passed |
| `base_image_site.py` from end to end | workstation, 3.12 against itself | not proven: filling the invented database was cut by the lane's ten-minute limit on a loaded machine; the other steps NOT_RUN. The part `tools` runs it on the test server |
| `base_image_arm64.sh` | - | NOT_RUN: compiled and read only |
| the versions of the base images and of 14 Alpine packages, both architectures, read again on 25.12 from the official registry and package index | workstation | the same digests and versions as on 21.12; there is still no `3.14-alpine3.25` |
| the image: build and smoke, **on older code** (75bf32f143, version 2.77.0), 24.12 | test server | PASS, 375 passed, 1 skipped. Not a result for this version |
| the image of the version itself: build, smoke, size, API document | test server | NOT_RUN |

## The run

The script for this branch is `base-2820.sh` (kept with the lead's scripts, not in the repository): `setup <commit of the final 2.81>`, `tools`, `smoke`, `image`, `suite 1` to `suite 48`,
`report`, `again`, `compare`, `arm64`, `cleanup`. `base-2820-window.sh` runs them in one command, the suite on 3.14 first. It starts at any hour the lead names, when no gate runs, on the release that
is the last one then (it was planned for 26.12, 20:00; that evening went to 2.81.2). It takes 4 hours, or as much as is left until 20 minutes before the nightly, which starts at 02:00 UTC. What changed between that tree and the final 2.82 is run again. It needs an empty server, 46 GB free (the smoke asks for 40 once more after the first image is built) and the seconds of the gate of 2.81. Results: `~/work/BASE-IMAGE-2820/out-2820/results`.

`base-2820.sh check` says beforehand whether the server is ready and changes nothing. Every part has a time limit; nothing starts after the end of the window and a part still running is cut ten minutes later. A red smoke that
left an image does not stop the suite. A process of the suite may take 300 s, or 1.6 times the longest single file when that is more: `test_meter_unit_flip_2810.py` alone took 605 s
in the gate of 2.81 and a file cannot be split, so the fixed limit would have cut it on every run. An image that does not run Python 3.14 stops everything. `base-2820-window.sh resume` goes on from where it stopped, without what has already passed.

**Rehearsed on the workstation on 25.12** with an invented repository, a fake docker and a fake queue (six parts in place of 48; the smoke, suite and compare scripts of this branch are the real ones,
their containers are not): all green; the build fails; a check of the smoke fails; a part is red; a part hangs; the build hangs; the window ends in the middle and is resumed; it ends while a part waits in
the queue; 31 GB free; an image on 3.12; a tree where the row was reverted; a full gate starts in the middle; the comparison is red. Each ended as it should and named what has no result.
It proves the order and the stops, not the image: no real build was made.

The trial tree is not the release. If the final 2.81 differs from it, `setup` says that the row does not merge: then merge `pilot/BASE-IMAGE-2810` into the final head instead, and take from this
branch `scripts/addon_image/`, `scripts/upgrade_proof.py` and `test_base_image_site_2820.py`.

## For the release notes of that version

- The first update downloads the new base (about 43 MB) and every package again, so it takes longer than usual.
- Back up before updating. Going back with a backup loses what was written after it.

## Answered by the owner, 25.12 in the evening

- The version arrives as an ordinary release, and the lab takes it first. **It is not published before automatic update is known to be off on every installation.**
- No rehearsal of a restore in the lab. The restore of a Home Assistant backup therefore stays untried (the plan says so).
- The installation in the lab still needs the owner's yes on the day itself. The build on 26.12 is preparation only.

Still open: the number of the version.

## Registry lines (for the lead; `management/*.json` is not edited here)

`tasks.json`, `BASE-IMAGE-ALPINE324-2750`: stays REVIEW; branch `pilot/BASE-IMAGE-2820`; release: its own, after 2.81; note "comparison on a full database and the aarch64 build prepared, NOT_RUN".
