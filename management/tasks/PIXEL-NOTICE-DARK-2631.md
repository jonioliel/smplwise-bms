# PIXEL-NOTICE-DARK-2631 — PIXEL-NOTICE-DARK-2631 - the 'wall notice board, all dark' pixel shot (41 px over a 40 px limit under pool load): find the unstable pixels, fix the cause or the mask

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** IN_PROGRESS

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
- **R-PIXEL-NOTICE-DARK-2631-1 / AT-PIXEL-NOTICE-DARK-2631-1:** pixel-home-next-2500.spec.ts:62 [desktop] 'wall notice board, all dark' (quarantined until 2026-12-18) is explained by its diff images captured on the runner under load; the cause (a paint that is not settled at the shot, an animation, a clock-dependent area) is fixed, or the unstable area masked with the evidence recorded; maxDiffPixels is not raised without that evidence; the quarantine entry is removed once the shot is green in a full gate.

## Deliverables
- Diff images (expected / actual / diff) of the shot from the runner under load, the cause, the spec or product fix, docs/changes/RELEASE-2631-ALL.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
