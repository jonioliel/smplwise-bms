# DANGER-WORDS-2820 — Which free texts are a danger

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-DANGER-WORDS-2820-1 / AT-DANGER-WORDS-2820-1:** Free-text requests: messages about danger, such as a trapped person, fire, smoke, an electric shock, an injury or a smell of gas, are recognised as urgent in many more wordings, also in English, Arabic and Russian. An everyday sentence such as "the smoke detector is beeping" is no longer marked urgent.; New requests are marked urgent by the new rules. Requests that already wait do not change, and neither do words that you added yourselves.; Requests: danger is not recognised while the automatic classification of requests is off. A danger in a second message of the same request raises the urgency, but sends no further alert.

## Deliverables
- docs/changes/DANGER-WORDS-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
