# RELEASE-2590-ALL — RELEASE-2590-ALL - 2.59.0, the combined release (2.58.1 train + 2.59 train + LOGO + WEBRTC), one gate

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** DONE

**Owner role:** release | **Hardware:** False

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
- **R-RELEASE-2590-ALL-1 / AT-RELEASE-2590-ALL-1:** The combined 2.59.0 release on release/2590-all (cut from release/2590-train; 2.58.1 train, 2.59 train, LOGO-INSTALLER-2590 and WEBRTC-REACH-2590 merged) passes ONE release gate, then is tagged and published; tag v2.59.0 = 34fcb7918 (merged into main, 6ee230008).

## Deliverables
- Train merges, version 2.59.0, bilingual changelog, UI rebuild, the release gate on the runner, the tag and the publish (the lead's)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
