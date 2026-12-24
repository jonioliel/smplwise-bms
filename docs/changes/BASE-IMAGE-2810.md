# BASE-IMAGE-2810 - the add-on on CPython 3.14 / Alpine 3.24, continued for 2.81

Continues `BASE-IMAGE-ALPINE324-2750` (its note, `docs/changes/BASE-IMAGE-ALPINE324-2750.md`, holds the package tables, the risks and the
rollback). Branch `pilot/BASE-IMAGE-2810` from `pilot/ELEC-METERS-2780` at d445cf73b, with the row (89ff1a733) merged in without a conflict.
No migration, no change of a Python package version, no product code changed.

**State, 24.12.2026: the whole backend suite on CPython 3.14 has no result yet.** The run (section 4) was handed to the server queue on 24.12 at 07:55, behind
everything else there, and is expected after the weekend. Until it is green this row does not board a release. Section 8 says what to fill in here, and from which file.

## 1. What the earlier note proved, and what it only stated

| Statement | Before this row | Now |
|---|---|---|
| the amd64 image builds from wheels only, tools and logins work inside it | proved on 2.73 and 2.75 (runner) | on this tree: NOT_RUN (section 5) |
| every pin supports 3.14 | proved (wheel tags, Requires-Python, closure) | read again, section 3 |
| the source holds nothing 3.14 refuses | a scratch scan, not kept | repeated with CPython 3.14 itself; a permanent test keeps it (section 2) |
| "incremental garbage collector: the memory profile may change" | stated | **does not apply**: 3.14.5 went back to the generational collector of 3.13 ([what's new, 3.14.5](https://docs.python.org/3.14/whatsnew/3.14.html)); the image carries 3.14.10 |
| stricter certificate checks (3.13) may refuse a private CA in verify mode | stated as a low risk | narrower: no product code loads a CA of its own (no `cafile` / `cadata` / `load_verify_locations`), so a verifying connection only ever trusted public CAs; pinned and unverified connections are not affected |
| the whole backend suite on 3.14 | NOT_RUN | **NOT_RUN** |
| memory, start-up time and size against the old base | size only | NOT_RUN; `base_image_compare.sh` measures them |
| data written on the new base opens on the old one | stated (SQLite file format) | NOT_RUN; `base_image_compare.sh` walks it |
| aarch64 | wheels and packages only | unchanged: NOT_RUN |

## 2. The source on 3.14

Read with CPython 3.14.9 (parsed and compiled, never imported): 3,057 files of `smplwise/`, `tests/` and `scripts/`, 11,232 literal SQL calls,
2,078 literal regular expressions, and every `module.name` of the standard library looked up on 3.14 itself.

| Question | Product (`smplwise/`) |
|---|---|
| modules and names removed in 3.13 / 3.14 | none (what is missing on the Windows interpreter is Linux-only: `fcntl`, `resource`, `os.killpg`, `os.waitid`) |
| `asyncio.get_event_loop()` | 10 calls, each inside a coroutine; no event-loop policy, no child watcher; own loops are made with `new_event_loop()` |
| `sqlite3`: named placeholders with a sequence, `version` | none; 1,186 calls build their SQL at run time and are covered only by the suite |
| `datetime.utcnow()` / `utcfromtimestamp()` | none (the `utcnow()` in the code is our own function and is timezone-aware) |
| `ast.Num` and the like; `return` in `finally`; invalid escapes | none; one test file has two `"\-"` escapes (a SyntaxWarning on 3.12 too) |
| `tarfile` | read as streams only (`legacy_source.py`), nothing is extracted to disk by it |
| `multiprocessing` / process pools (forkserver by default) | not used |
| annotations evaluated late (PEP 649) | nothing reads `__annotations__`; every file with a request or response model has `from __future__ import annotations`, whose behaviour did not change |

`tests/test_python314_ready_2810.py` keeps this: the gate runs on 3.12, and code that only 3.14 refuses would pass it and fail on a site.

One test depended on the interpreter: `test_route_cache.py::test_the_order_of_an_enum_is_no_difference_its_values_are` proves that `typing` hands
out an older equal union with another order. 3.14 builds every union anew, so the written order stays (seen with the interpreter alone; the test itself
is NOT_RUN on 3.14); the test now states both. For the product this is an improvement (the order of an `enum` in the API document no longer depends on what ran before).

## 3. The locked dependencies on 3.14

Source: the JSON of each pinned release on PyPI (`https://pypi.org/pypi/<name>/<version>/json`), read 22.12.2026. 49 of 49 pins admit 3.14 and have a musl wheel
for x86_64 and aarch64: 10 with a `cp314` wheel, 6 with an `abi3` wheel, 33 pure Python; none yanked, none built from source. 37 declare 3.14 in their
classifiers. The 12 that do not: brotli, httptools and uvloop ship `cp314` wheels, uharfbuzz `abi3`; tzdata is data; click, defusedxml, h11,
httpcore, httpx 0.27.2, sniffio and websockets 15.0.1 are pure Python with no statement about 3.14 - for these seven the evidence is the suite.

## 4. The run on the test server (each job through `~/work/slotb.sh`, never beside a gate)

`run.sh 48 4 2` in the row's folder on the runner does the whole of it: the checkout, the cleanup of the images of 21.12, then

1. `base_image_smoke.sh --keep --beside-tests`: the image of this tree and its smoke (about 6 minutes);
2. `backend_suite_in_image.sh image OUT`: that image plus the gate venv's pytest, PyMuPDF and ruff, and git, node, util-linux;
3. `backend_suite_in_image.sh K/48 OUT 2`: 48 parts of two processes, at most four parts at once. By the seconds measured in the 2.77 gate
   (13,481 s for 53,030 tests in 1,431 files) a process takes about 2.5 minutes; past 5 minutes it is stopped and reported as CUT, which is no result;
4. `base_image_compare.sh OUT`: the same tree on the old base; size, three starts each, memory, the API document of both, and one data folder opened by
   the old, the new and the old image again.

A failure is run again on the runner's 3.12 venv in the same checkout before it counts against 3.14. Afterwards: `base_image_compare.sh --cleanup OUT`,
`base_image_smoke.sh --cleanup-only --out OUT/new`, and the checkout is removed.

## 5. Results

| Check | Where | Result |
|---|---|---|
| source scan with CPython 3.14.9 (section 2) | workstation | no finding in the product |
| pins against PyPI (section 3) | workstation | 49 of 49 |
| base tags in the registry, 22.12: `3.14-alpine3.24` for the three names; `3.14-alpine3.25` | workstation | present, the digests of the earlier note; still 404 |
| `test_python314_ready_2810.py` | workstation, 3.12 | 24 passed |
| `test_route_cache.py` | workstation, 3.12 | 5 passed |
| both of them, and the whole suite, on 3.14 | runner | NOT_RUN |
| the image of this tree: build, smoke | runner | NOT_RUN |
| size, start-up time, memory, API document, way back against the old base | runner | NOT_RUN |
| aarch64 | - | NOT_RUN (no emulation on the runner) |

## 6. What is missing before a release

1. **The suite on 3.14, green** (section 4), and the smoke on the tree that ships.
2. **Architectures.** `config.yaml` offers amd64 and aarch64. amd64 is built and smoke-tested (2.75 tree). aarch64 rests on wheels and package versions only: either an
   emulated build on the runner (the owner installs qemu / binfmt once) or one install on a real aarch64 device.
3. **Size.** The image was 4.3 MB smaller than on the old base (2.75: 203.0 against 207.3 MB, compressed content). The first update of a site downloads
   the new base (42.6 MB) and every package again, because no layer is shared.
4. **Start-up time and memory** against the old base: NOT_RUN. Only one figure exists, 442 MB right after the start (2.75).
5. **The way back.** Restoring the add-on backup taken before the update brings the old image without a build; data written since is lost. Going back by a patch release keeps the
   data; that the old image opens a database the new one wrote is stated, not yet shown.
6. **A day on a lab installation** with the owner's approval: snapshots and exports of real recorders, H.265, the bill PDF, a plan upload.
7. **The gate stays on 3.12.** The permanent check of section 2 covers what can be read in the source; a 3.14 lane in the nightly would cover the rest.

## 7. Registry lines (for the lead; tasks.json and test_catalog.json not edited)

- tasks.json `BASE-IMAGE-ALPINE324-2750`: stays REVIEW; branch `pilot/BASE-IMAGE-2810`; release 2.81; note "suite on 3.14 prepared, NOT_RUN".
- test_catalog.json: `BASE-IMAGE-2810-READY` - `test_python314_ready_2810.py`: 24 passed (3.12). `BASE-IMAGE-2750-SUITE-314`: NOT_RUN.
  `BASE-IMAGE-2810-COMPARE` - `base_image_compare.sh`: NOT_RUN.

## 8. To finish this note

The run writes into `~/work/BASE-IMAGE-2810/` on the test server. It tests `75bf32f143`, the 2.78 tree of this branch: the commits after it are this document only.
`progress.txt` has one line per step and ends with `ALLDONE`. A `STOP:` line there means that the steps after it did not run and stay NOT_RUN.

| Fill in | From |
|---|---|
| section 5, "the image of this tree: build, smoke"; section 1, first line | `new/report.txt`: PASS or FAIL per step, last line `BASE_IMAGE_SMOKE: ...`; a log per step beside it |
| section 5, "the whole suite, on 3.14"; section 1, "the whole backend suite on 3.14" | `suite/summary.txt`: one line per attempt of a part, 48 parts. `REFUSED` is an attempt that a gate turned away and is repeated, so the last line of a part counts. All 48 have to say PASS; the totals of the lines are the number of tests |
| section 2, last paragraph: `test_route_cache.py` on 3.14; section 5, `test_python314_ready_2810.py` on 3.14 | the part whose `suite/p<K>of48.s<1 or 2>.files` names the file, and its `.log` and `.xml` |
| section 1, "memory, start-up time and size" and "data written on the new base"; section 5, the comparison; section 6, items 3, 4 and 5 | `compare.out`: `== size`, `== start` (three starts of each), `== openapi`, `== rollback`, last line `BASE_IMAGE_COMPARE: ...` |
| section 7, the three statuses | the lines above |

What to do with what is not green, in the checkout `~/work/BASE-IMAGE-2810/src`, each through the queue:

1. FAIL: the names are in the `short test summary info` of `suite/p<K>of48.s<n>.log`. Run the same tests on the 3.12 venv of the server. Red there too: the tree or the
   machine, not 3.14. Green there: `scripts/addon_image/backend_suite_in_image.sh only ~/work/BASE-IMAGE-2810/suite NAME tests/test_x.py::test_y` once more on 3.14. Red again
   is a finding of 3.14, and is fixed in this branch.
2. CUT: a process passed 300 seconds. It is no result. Run the files of its `.files` list with `only`, in two halves, with `SUITE_LIMIT_S=300`.
3. The tree that ships is not the tree of this run. Before the row boards 2.81 the branch is merged with the line of 2.81; the smoke and the suite run on the merged tree, at
   least the test files that were added or changed since `75bf32f143` and those of the product files that were (`git diff --name-only 75bf32f143 <merged head> -- smplwise_vms/backend`).
4. Afterwards the cleanup of section 4, last line.

Independent of the run and still open: section 6, items 2 (aarch64) and 6 (a day on a lab installation, with the owner's approval).
