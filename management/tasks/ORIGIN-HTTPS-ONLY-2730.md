# ORIGIN-HTTPS-ONLY-2730 — Origin check on the public cookie routes: only the secure origin of the public hostname counts as the site's own

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-ORIGIN-HTTPS-ONLY-2730-1 / AT-ORIGIN-HTTPS-ONLY-2730-1:** The shared Origin check used by the resident gate and the vendor portal treats an Origin as the site's own only when its scheme, host and port are those of the public secure origin; any other scheme with the public hostname is refused with the same refusal as a foreign Origin on every gate and portal cookie route; requests with no Origin and the local add-on rules are unchanged; red tests first. Target 2.73.

## Deliverables
- A branch on top of VENDOR-PORTAL-ORIGIN-CHECK-2730, red tests, the check, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
