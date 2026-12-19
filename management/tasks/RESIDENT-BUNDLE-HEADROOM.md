# RESIDENT-BUNDLE-HEADROOM — The residents' page has 513 bytes left of its 43,008-byte budget: a small weight saving before the next feature on the page, the cap not raised

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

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
- **R-RESIDENT-BUNDLE-HEADROOM-1 / AT-RESIDENT-BUNDLE-HEADROOM-1:** Measure the residents' page (js + css of dist-resident, node gzip - unit-resident-2690's own measure) and save enough weight for the next planned feature of the page, measured before it starts, without raising the 42 KB cap (43,008 bytes) and without a change of behaviour or text; unit-resident-2690 and the residents' evidence specs stay green; done before the next change that grows the page (the lead's decision 18.12, option a).

## Deliverables
- A small frontend row: the measurement, the saving, unit-resident-2690 and the residents' evidence specs; change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
