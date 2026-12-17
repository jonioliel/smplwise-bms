# WISKEY-REFUSAL-HE — A WisKey refusal code is never shown raw: a Hebrew and English catalogue of the known codes, a general sentence for an unknown one, the code in a folded 'Technical details' block (the 2.70 train)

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
- **R-WISKEY-REFUSAL-HE-1 / AT-WISKEY-REFUSAL-HE-1:** When an error answer carries details.wiskey_code, describeError shows the catalogue's sentence in the page's language; the door result's text never holds the code (it is in `technical`); the per-screen reason tables (station operations, door technical writes, schedule editor, conflicts / alerts panel) fall back to the general reason, never the code; the conflicts / alerts panel, the bridge-key card's service-grant refusal and the installer's maintenance job rows show the code only in a folded 'Technical details' block; every catalogue entry has Hebrew and English without the code. Display only: no permission, outcome or door logic changes. On the phone the home screen's refusal toast stays inside the screen (train fix 537915dc0). Change note docs/changes/WISKEY-REFUSAL-HE.md.

## Deliverables
- Branch pilot/WISKEY-REFUSAL-HE (cut from release/2670-all at c75a1f33e; head 2d516368a), change note docs/changes/WISKEY-REFUSAL-HE.md, frontend/src/api/wiskey-refusal.ts and its English pack, components/wiskey-technical.ts, frontend/tests/unit-wiskey-refusal-he-2700.spec.ts, frontend/tests/evidence-wiskey-refusal-he-2700.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
