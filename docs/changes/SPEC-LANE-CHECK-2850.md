# SPEC-LANE-CHECK-2850 - what the full gate of 2.83 said after four hours, said in seconds

Branch `local/SPEC-LANE-CHECK-2850`, on `442c16bc07` (the candidate of 2.83). Tests and tools only.

## Seen

The second full gate of 2.83 was red on specs, not on the product. Two bill specs open the electricity pages on their harness page, which only the
dev server has; their header did not say so, so the gate ran them on the build, where they waited until their time was over. A lazy chunk of the
public page had its rule in one of the two specs that hold the size budget and not in the other.

## Change

- `scripts/gate/lint_spec_lane.py` reads the spec files and starts nothing. It follows the imports, so a page that a helper opens is found too.
  `build`: the spec needs the dev server and the gate would run it on the build. `desktop`: it runs there without a size in its header, so on a
  desktop only; refused for a new or changed file (`--new-since <ref>`, or files by name), counted for the older ones. `budget`: a rule or a cap that
  is in one of the two budget specs alone, or a chunk of `src/public-ticket` without a rule.
- `test_gate_spec_lane_2850.py` runs it on trees made for the test and on the tree itself, and holds its two patterns and its 70 lines to those of
  `release_gate.py`. It is on the list of the files that every gate runs.
- `evidence-plan-package.spec.ts` says why it is not a finding: its first part skips itself on a build.
- Twenty specs of the dev server that are written for every size, and named none, name the three now: 14 that say "every project" in words and 6 that
  measure or take pictures by the size. One comment line each. The gate ran them on a desktop only.

The engine of the gate is not changed: the check runs with the backend tests, and by hand before a gate.

## Checks

On the workstation: `test_gate_spec_lane_2850.py` 13 passed, `test_gate_always_run.py` 19 passed. The check on the tree: nothing found in 1,937 files, about
20 s. With the three spec files as they were at `568365e6b3` it names the two bill specs and the missing rule, and nothing else.

On the test server at `442c16bc07`: the twenty specs on a tablet and a phone, all green. `release_gate.classify` gives each of them the three sizes.

NOT_RUN: the check itself on the test server, the full gate, ruff (not installed on the workstation).

## Left as it is

48 older specs run on a desktop only, because their header names no size. They are not changed here: on a phone and a tablet they have not run in a gate,
so each needs a run of its own first.
