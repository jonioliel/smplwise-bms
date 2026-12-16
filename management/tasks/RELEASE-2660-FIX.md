# RELEASE-2660-FIX — The fixes of the red full gate run2660r1: the total after "מתוך", the count-form recordings and baselines, two registry items

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P1 | **Status:** DONE

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RELEASE-2660-ALL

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
- **R-RELEASE-2660-FIX-1 / AT-RELEASE-2660-FIX-1:** A number right after "מתוך" is a total: its digit and the words after it stay as written (both count-form twins, the shared cases); the English fraction keeps its plural; the tests and recordings that TEXTS-FLAKES-2660's count forms changed follow the wording only (each characterisation answer proven to change by the count words alone, 21 pixel baselines looked at one by one); the two TEXTS-FLAKES scanners run in every gate; POST /recording-proof/check stays gated by its own require(system.configure) and its answer's deny filter is listed after it. Change record docs/changes/RELEASE-2660-ALL.md section 5.4.

## Deliverables
- On release/2660-all: d2a8d9708 (product: count-form.ts TOTAL, count_form._TOTAL, services/storage.py, contracts/count_forms_cases.json +9, both guards), 45cbc445f (recordings, expectations, gate_always_run.json, the step-up ratchet), dae39e94e (21 pixel baselines), 895701a5f (the second count expectation of the import test), 0eef672ad (the UI rebuilt at 895701a5f), 4a609e1a1 (two expectations of the total after "מתוך"); docs/changes/RELEASE-2660-ALL.md section 5.4

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
