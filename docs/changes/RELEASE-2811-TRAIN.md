# RELEASE-2811-TRAIN - the train of 2.81.1

A fix version for the calls of the intercom. Branch `pilot/TRAIN-2811`, on 2.81.0 (`v2.81.0`, `a6c5aca472`). No migration, no new package, no setting, a small change of the server (the alerts of the water meters, urgent reports in the quiet hours) and no change of the bridge.
The commits were picked one by one from the branches of the rows (`assemble_2811.sh`), because those branches also stand on parts of other versions.

## 0. In the train

| # | Row | Commits |
|---|---|---|
<!-- in the train -->
| 1 | RING-DURING-READ-2820 | `761be1f277`, `936bc427a2`, `c158e11bb3`, `9aebac439a`, `c60897e206`, `4e6fc917d3`, `c949da9a90`, `ad4781c833`, `bbf1d205a3`, `e23d79d314`, `0241686c82`, `77cccd1c80`, `81d31eab7c` |
| 2 | TALK-MIC-TRUTH-2811 | `f2483777f3`, `ac47e7e715`, `65c9a953a5`, `b13f5b640b`, `cbe0d790bd`, `a3111b3f93`, `3db773242d`, `d9dca60ea2`, `dfd99348b8` |
| 3 | WATER-ONE-METER-2811 | `189f65efac`, `837e94038f` |
| 4 | INTAKE-URGENT-RINGS-2811 | `803da06467`, `b71f8895e0`, `3e4a1aa066`, `7c98962754` |
<!-- end of the rows in the train -->

What each one is:

- RING-DURING-READ-2820: a ring is not lost while the list of calls is being read
- TALK-MIC-TRUTH-2811: what the screen says of the microphone, and a microphone that is let go
- WATER-ONE-METER-2811: an error at one water meter stops the alerts of no other meter
- INTAKE-URGENT-RINGS-2811: an urgent request that waits for approval rings in the quiet hours

## 1. The commits

- `761be1f277` RING-DURING-READ-2820: a ring that comes during a read of the calls is not dropped
- `936bc427a2` RING-DURING-READ-2820: an element that left the page during a read does not ring
- `c158e11bb3` RING-DURING-READ-2820: the storm of notices is held to a pace, not to a number
- `9aebac439a` RING-DURING-READ-2820: an element off the page does not draw, so it does not ring
- `c60897e206` RING-DURING-READ-2820: a read of the calls that hangs ends after 8 seconds
- `4e6fc917d3` RING-DURING-READ-2820: a read that failed after a ring is tried again after 4 seconds
- `c949da9a90` RING-DURING-READ-2820: no microphone for somebody who answered and left the screen
- `ad4781c833` RING-DURING-READ-2820: no microphone for a call that ended before the station's details came
- `bbf1d205a3` RING-DURING-READ-2820: one talk at a time, and an open microphone is never without its line
- `e23d79d314` RING-DURING-READ-2820: the details of a station end after 8 seconds, and "decline" with them
- `0241686c82` RING-DURING-READ-2820: a slow server and the details of a station, a known limit
- `77cccd1c80` RING-DURING-READ-2820: details of a station that are late are read again at the next "answer"
- `81d31eab7c` RING-DURING-READ-2820: the pinned words of the read of the calls follow the new code, as strict as before
- `f2483777f3` TALK-MIC-TRUTH-2811: what the call sheet says of the microphone, its release and the end of its time (red)
- `ac47e7e715` TALK-MIC-TRUTH-2811: "they can hear you" only while the microphone is open
- `65c9a953a5` TALK-MIC-TRUTH-2811: a microphone whose setup fails is let go
- `b13f5b640b` TALK-MIC-TRUTH-2811: a talk ends on this side too when its time is over
- `cbe0d790bd` TALK-MIC-TRUTH-2811: without a talk on this device the sheet says only that
- `a3111b3f93` TALK-MIC-TRUTH-2811: the change, what ran on the workstation, and what is left for 2.82
- `3db773242d` TALK-MIC-TRUTH-2811: the five failures of the screen run as they were seen, their cause is not proven
- `d9dca60ea2` TALK-MIC-TRUTH-2811: the second screen run on the workstation, and what is still open
- `dfd99348b8` TALK-MIC-TRUTH-2811: the microphone spec leaves no globals behind
- `189f65efac` WATER-ONE-METER-2811: an error at one water meter stops the alerts of no other meter
- `837e94038f` WATER-ONE-METER-2811: what was wrong, what it does now, what ran
- `803da06467` INTAKE-URGENT-RINGS-2811: an urgent request that waits for approval is sent as critical
- `b71f8895e0` INTAKE-URGENT-RINGS-2811: only what was sent after the request became urgent counts as a notification of it
- `3e4a1aa066` INTAKE-URGENT-RINGS-2811: the change document with the results of the tests
- `7c98962754` INTAKE-URGENT-RINGS-2811: why two groups were started twice

Of the train itself: `efbf00e2e6` docs(release): RELEASE-2811-TRAIN - the train document, the rows and the draft of the changelog, `6bf9c22438` release: 2.81.1 - version bump, and the 2.81.1 CHANGELOG section is no longer a draft, `7ffad41c2b` release: 2.81.1 - rebuilt UI at 6bf9c2243, `d340284f6d` fix(video): RING-DURING-READ-2820 - the shortest time between two reads is not exported (after the first gate run), `fc7d5cc388` release: 2.81.1 - rebuilt UI at d340284f6.

## 2. Where the two rows meet

`frontend/src/home/sw-home-call.ts`: RING-DURING-READ-2820 adds the line of an open microphone of another call, TALK-MIC-TRUTH-2811 the words about the microphone of the call in front. No line is common. The talk itself
(`frontend/src/wiskey/talk-session.ts`, `talk-mic.ts`) is changed by TALK-MIC-TRUTH-2811 alone and is used by both, so the specs of both rows run on the tree of the train, and not only on their own branches.

## 3. The scope of the gate

- [x] the lead chose, 2026-12-25: full
- [x] a green full gate is what the standing approval of the owner is for

A targeted gate runs what the engine selects for these files and the core. `pre_gate.sh run all` adds the screens of the calls, the home interface and the intercom in three sizes, their server tests, every recorded
picture and the matrix; `prepare_2811.sh` adds all unit specs, the types and the scans. The server tests of bills, meters, water, tenants, tickets, cameras and backups, and the other screen specs, stand on the gate of 2.81.0.

Known before the gate: `unit-fix-fe3-2571-ui.spec.ts` line 193 on a tablet is a layout fault that is there since 2.79 or earlier, not a flaky test and not of
these rows; to be fixed in 2.82 (FORM-ERROR-SEEN-2820).

Eight groups of the branch of the ring alone did not run on the test server (its unit run had four falls, from an older copy of
`unit-strip-restless-2810.spec.ts`; the tree here has the one of `v2.81.0`). They are not a condition: the full gate runs every test on this tree.

## 4. 2.82

The same commits are on `pilot/RING-DURING-READ-2820`, which is not merged into 2.82: they come with `release/2811-all`. Tried with `git merge-tree` on 25.12: the only conflicts are the generated files and the registry.

## 5. Before the cut

An open line stops the publish (`rel2811.py rows`).

- [x] 2.81.0 is published, and this branch stands on `v2.81.0`
- [x] both writers called their last head green, and the tree has it (`assemble_2811.sh` says READY)
- [x] `docs/changes/TALK-MIC-TRUTH-2811.md` is pushed, with its verification filled in
- [x] the specs of both rows are green together on the built interface (`23e3d7c7e3` on the test server, 2026-12-25 20:21; its `frontend` is the one of this tree)
- [x] the count of the languages was run on this tree (new texts in Hebrew and in English): 2026-12-25 at `7ffad41c2b` on the test server, the ratchet of the languages and the count forms are clean

## 8. The release gate and the publish (2026-12-26)

* **Run 1, full (`tr2811r1`):** at `5ae1e35908`, 25 December 20:13 to 23:59 UTC, 225 min: **FAIL**, without a test that failed.
  requirements 1 pass; backend 57055 pass, 39 skipped; tsc 1 pass; build 1 pass; build_resident 1 pass; fe_static 3 pass, 1 fail; release_check 1 pass; preview 36674 pass, 12382 skipped; dev 1407 pass, 275 skipped; fixture 324 pass, 173 skipped; visual 72 pass; pixel 542 pass, 89 skipped; addon_build 1 pass.
  No test was flaky, and no group was cut off at the time limit.
  The one failure is `unused-exports.mjs --enforce`: `NOTICE_GAP_MS` in `frontend/src/components/incoming-call-logic.ts` was exported and used only in its own file (RING-DURING-READ-2820, `761be1f277`). Nothing that a user sees depends on it.
* **The fix:** `d340284f6d` takes the word `export` away. The interface was built again in `fc7d5cc388`.
* **Run 2, targeted, after run 1 (`tr2811r2`):** at `fc7d5cc388`, 26 December 00:15 to 00:39 UTC, 23 min: **PASS**. It stands on run 1 (its coverage anchor): 2 commits and one product source file changed since. It ran 221 of 1585 server test files and 195 of 1820 browser specs: the core, and what the changed file touches. The rest stands on run 1.
  requirements 1 pass; backend 6087 pass, 12 skipped; tsc 1 pass; build 1 pass; build_resident 1 pass; fe_static 4 pass; release_check 1 pass; preview 4223 pass, 1730 skipped; dev 21 pass, 4 skipped; fixture 1 pass; visual 72 pass; pixel 81 pass, 9 skipped; addon_build 1 pass. No test failed and none was flaky.
* **Why it was not seen before the gate:** the short checks of the train (`train_2811.sh`) did not run the check of the unused exports. It takes 3 seconds and belongs to them from 2.81.2 on.
* The known layout fault of `unit-fix-fe3-2571-ui.spec.ts` line 193 on a tablet did not show in run 1. It is still open, for 2.82 or for 2.81.2 with FORM-ERROR-SEEN-2820.
* Tested on invented data only. Nothing was installed at a site.
