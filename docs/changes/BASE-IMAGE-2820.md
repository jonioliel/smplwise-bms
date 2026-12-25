# BASE-IMAGE-2820 - the add-on on CPython 3.14 / Alpine 3.24, as a version of its own

Continues `BASE-IMAGE-2810` (`docs/changes/BASE-IMAGE-2810.md` holds the reading of the source, the pins, the run on the test server and what to do with a red part; every
section number below is of that note). Branch `pilot/BASE-IMAGE-2820` = `pilot/BASE-IMAGE-2810` (406b650faf) with the trial tree of 2.81 (52c6accc8d) merged in, without a conflict.
No migration, no change of a Python package version, no product code changed.

**Decided on 25.12.2026 by the lead: this row leaves 2.82 and goes out as a version of its own, with nothing else in it.** Everything here is prepared; no image is built and nothing of it is run before
2.81 was checked and published.

## The five conditions of its release

| # | Condition | How | State |
|---|---|---|---|
| 1 | the whole backend suite on the new base | `backend_suite_in_image.sh`, 48 parts (section 4) | NOT_RUN |
| 2 | back to the previous base on a copy of a database of a real site's size, all of it invented | `base_image_site.py`, steps `seed` to `back` | NOT_RUN |
| 3 | memory and start against the old base, with a limit that fails | `base_image_site.py`, step `cost` | NOT_RUN |
| 4 | a build for aarch64 | `base_image_arm64.sh` | NOT_RUN; it needs the emulation on the test server, which the owner installs |
| 5 | a day on the lab installation | the owner's approval first | not approved, not touched |

Beside them `base_image_compare.sh` still reads the size, the start on an empty folder and the API document of both bases.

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

## What was checked on the merged tree

| Check | Where | Result |
|---|---|---|
| the Python files that changed since 2.80 (3970af4e3d): 230, of them 120 of the product, compiled with CPython 3.14.9, a warning counts as an error | workstation | no finding |
| a text search in the 120 product files for `get_event_loop`, `tarfile`, `multiprocessing`, process pools, `sqlite3.version`, `utcfromtimestamp`, own certificate authorities, and models without the postponed annotations | workstation | nothing |
| `requirements.txt` and `constraints.txt` between 2.80 and the trial tree | git | unchanged, so section 3 (49 of 49 pins) holds |
| `test_python314_ready_2810`, `test_route_cache`, `test_python_constraints_2407`, `test_supervisor_build_check`, on 3.12 | workstation | passed |
| `test_gate_trust_2570` on 3.12 | workstation, Windows | 3 failed: two call `os.killpg`, which Windows has not; the third is not explained. To be read on Linux |
| `test_base_image_media_2750`, `test_base_image_recorder_auth_2750` | - | NOT_RUN |
| `test_base_image_site_2820` (the limits really fail) | - | NOT_RUN: waits in the queue of the workstation |
| `base_image_site.py` from end to end, `base_image_arm64.sh` | - | NOT_RUN: compiled and read only |
| the image: build, smoke, size, API document | test server | NOT_RUN |

## The run

The script for this branch is `base-2820.sh` (kept with the lead's scripts, not in the repository): `setup <commit of the final 2.81>`, `tools`, `smoke`, `image`, `suite 1` to `suite 48`,
`report`, `again`, `compare`, `arm64`, `cleanup`. It needs an empty server, 40 GB free and the seconds of the gate of 2.81. Results: `~/work/BASE-IMAGE-2820/out-2820/results`.

The trial tree is not the release. If the final 2.81 differs from it, `setup` says that the row does not merge: then merge `pilot/BASE-IMAGE-2810` into the final head instead, and take from this
branch `scripts/addon_image/`, `scripts/upgrade_proof.py` and `test_base_image_site_2820.py`.

## For the release notes of that version

- The first update downloads the new base (about 43 MB) and every package again, so it takes longer than usual.
- Back up before updating. Going back with a backup loses what was written after it.

## Registry lines (for the lead; `management/*.json` is not edited here)

`tasks.json`, `BASE-IMAGE-ALPINE324-2750`: stays REVIEW; branch `pilot/BASE-IMAGE-2820`; release: its own, after 2.81; note "comparison on a full database and the aarch64 build prepared, NOT_RUN".
