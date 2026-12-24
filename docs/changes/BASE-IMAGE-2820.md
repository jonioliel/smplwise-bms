# BASE-IMAGE-2820 - the add-on on CPython 3.14 / Alpine 3.24, moved from 2.81 to 2.82

Continues `BASE-IMAGE-2810` (`docs/changes/BASE-IMAGE-2810.md` holds the reading of the source, the pins, the run on the test server and what to do with a red part; every
section number below is of that note). Branch `pilot/BASE-IMAGE-2820` = `pilot/BASE-IMAGE-2810` (406b650faf) with the trial tree of 2.81 (52c6accc8d) merged in, without a conflict.
No migration, no change of a Python package version, no product code changed.

**State, 24.12.2026: the image of this tree and the whole backend suite on CPython 3.14 are NOT_RUN. Until both are green this row does not board a release.**

## What was checked on the merged tree

| Check | Where | Result |
|---|---|---|
| the Python files that changed since 2.80 (3970af4e3d): 230, of them 120 of the product, compiled with CPython 3.14.9, a warning counts as an error | workstation | no finding |
| a text search in the 120 product files for `get_event_loop`, `tarfile`, `multiprocessing`, process pools, `sqlite3.version`, `utcfromtimestamp`, own certificate authorities, and models without the postponed annotations | workstation | nothing |
| `requirements.txt` and `constraints.txt` between 2.80 and the trial tree | git | unchanged, so section 3 (49 of 49 pins) holds |
| the seven test files of the row (`test_python314_ready_2810`, `test_route_cache`, `test_python_constraints_2407`, `test_supervisor_build_check`, `test_gate_trust_2570`, `test_base_image_media_2750`, `test_base_image_recorder_auth_2750`), on 3.12 | test server, Linux | in the queue; see the lead's log until this line is filled in |
| the image: build, smoke | test server | NOT_RUN: no image is built beside a full test run |
| the whole suite on 3.14; size, start, memory and the way back against the old base | test server | NOT_RUN |
| aarch64 | - | NOT_RUN (no emulation on the test server) |

## The run

The script of section 4 for this branch is `base-2820.sh` (kept with the lead's scripts, not in the repository): `setup <commit of the final 2.81>`, `smoke`, `image`, `suite 1` to `suite 48`,
`report`, `again`, `compare`, `cleanup`. It needs an empty server, 40 GB free and the seconds of the gate of 2.81. Results: `~/work/BASE-IMAGE-2820/out-2820/results`.

The trial tree is not the release. If the final train of 2.81 differs from it, `setup` says that the row does not merge: then merge `pilot/BASE-IMAGE-2810` into the final head instead (the row
itself is 30 files) and give `setup` that commit.

## Still open

1. The run above, green.
2. aarch64: an emulated build (the owner installs the emulation on the server once) or one installation on a real device.
3. A day on a lab installation, with the owner's approval.

## Registry lines (for the lead; `management/*.json` is not edited here)

`tasks.json`, `BASE-IMAGE-ALPINE324-2750`: stays REVIEW; branch `pilot/BASE-IMAGE-2820`; release 2.82; note "suite on 3.14 prepared, NOT_RUN".
