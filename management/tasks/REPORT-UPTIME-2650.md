# REPORT-UPTIME-2650 — Monthly report: a recorder's outage counts for its cameras; nvr.offline and superseded rows are one outage; the note names the waiting times that are set; quiet notices and short silences of before 2.64.1 stay on the recorder's row; camera-only line with the recorder alerts off

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** PROOF-FIX-2641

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
- **R-REPORT-UPTIME-2650-1 / AT-REPORT-UPTIME-2650-1:** Monthly report: a recorder's outage counts for its cameras; nvr.offline and superseded rows are one outage; the note names the waiting times that are set; quiet notices and short silences of before 2.64.1 stay on the recorder's row; camera-only line with the recorder alerts off. A start-up marker records when the site first ran this rule set (kept across a restore); the all-available line appears only in a month without any outage. No migration, no new route. Change note docs/changes/REPORT-UPTIME-2650.md.

## Deliverables
- Branch pilot/REPORT-UPTIME-2650, change note docs/changes/REPORT-UPTIME-2650.md, tests/test_report_uptime_2650.py (54 tests), evidence-insights.spec.ts (5 tests added), test_routers_table_2440.py start-up order

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
