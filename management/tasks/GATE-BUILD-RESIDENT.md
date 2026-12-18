# GATE-BUILD-RESIDENT — The release gate builds the residents' page it tests (npm run build:resident, category build_resident) and hands it to every Playwright run as SW_RESIDENT_BUNDLE (the 2.71 train)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** None

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "balanced",
  "review": "balanced",
  "effort": "medium",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-GATE-BUILD-RESIDENT-1 / AT-GATE-BUILD-RESIDENT-1:** scripts/gate/release_gate.py runs a build-resident phase after the operator build and before any static check or Playwright run (v1 and v2 schedules): it removes a previous frontend/dist-resident, runs npm run build:resident (budget GATE_RESIDENT_BUILD_SECS, default 600 s, log build_resident.log) and keeps the bundle's path; run_pw gives every Playwright run SW_RESIDENT_BUNDLE=<that folder> (an empty value without a build, never an inherited one); category build_resident is a hard, deterministic FAIL on a non-zero exit, a timeout or no index.html, and SKIPPED with no process on a branch without the script; no count baseline. Every residents' spec reads SW_RESIDENT_BUNDLE first. The runner's engine is re-installed from the train's commit (engine_sync install) before the first gate that needs it. Change note docs/changes/GATE-BUILD-RESIDENT.md.

## Deliverables
- Branch pilot/GATE-HARDEN-2710 (cut from release/2700-all at 219f0d797; code 312826cd9, head 6364dee42, shared with DOOR-AUTOMATION-SHARD-DB-FLAKE): scripts/gate/release_gate.py, scripts/gate/gate_summary.py, smplwise_vms/backend/tests/test_gate_build_resident.py, change note docs/changes/GATE-BUILD-RESIDENT.md; the engine install on the runner from the train's commit (change note section 4) before the 2.71 gate

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
