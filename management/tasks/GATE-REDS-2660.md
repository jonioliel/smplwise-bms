# GATE-REDS-2660 — Specs red on v2.64.1, the flaky tests of gate 2641r1, the gate's one-project header rule

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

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
- **R-GATE-REDS-2660-1 / AT-GATE-REDS-2660-1:** The specs found red on v2.64.1 (evidence-devices 6a glass, evidence-devices-tiles 512 and 451, evidence-remote-video 436, evidence-plan-studio-3 and -4 first tests, evidence-editor-move 739 and 325, evidence-presence-2280-layout 77) follow the product as built, the flaky tests of gate 2641r1 have their causes fixed (test_f3a_doorwin_dw03_295, layout-dd-first-paint 108 with the product fix of the header's first paint, evidence-media-screens 490, evidence-local-user-create-2438), and the gate's 'one project' header rule matches the whole words only. Change note docs/changes/GATE-REDS-2660.md.

## Deliverables
- Branch pilot/GATE-REDS-2660, change note docs/changes/GATE-REDS-2660.md, src/shell/header-fit.ts (placement 3 waits for a late heading), tests/helpers/plan-point.ts, the spec fixes, tests/phone-skip-list.json (+2), scripts/gate/release_gate.py classify() and three selftest_gate.py cases

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
