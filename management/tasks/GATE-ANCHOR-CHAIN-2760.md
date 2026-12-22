# GATE-ANCHOR-CHAIN-2760 — Gate engine: a chain of targeted runs anchors on the full run it began from, a full run instead of a targeted one is announced, and no job without tests

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-GATE-ANCHOR-CHAIN-2760-1 / AT-GATE-ANCHOR-CHAIN-2760-1:** A targeted run after a green targeted run finds the red full run at the start of its chain as its anchor, when every failure of that run was run again and passed in one of the links; any doubt keeps the full tier, with the reason in the anchor record; a requested targeted run that becomes a full one says so in gate_status.json (tier_fallback: the reason and the expected minutes) from the first write; a planned Playwright job whose files hold no test for its projects is left out only when another job runs them; the engine's self-tests are green.

## Deliverables
- scripts/gate/gate_entry.py, release_gate.py, release_gate2.sh, engine_sync.py, selftest_gate_anchor_chain_2760.py; docs/changes/GATE-ANCHOR-CHAIN-2760.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
