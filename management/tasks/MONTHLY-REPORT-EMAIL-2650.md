# MONTHLY-REPORT-EMAIL-2650 — Full monthly building-manager report by e-mail (2.64.0 row)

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
- **R-MONTHLY-REPORT-EMAIL-2650-1 / AT-MONTHLY-REPORT-EMAIL-2650-1:** Ideas page 12.12 idea 5 (unanswered = recommendation): the monthly building report gains the sections costs, water, incidents and camera/recorder availability from data Arx already keeps, each behind its module and permission; a section with nothing measured is omitted with reason no_data, never an empty table; a section added later joins an old saved choice, a removed one stays removed; the PDF has a cover (site, month, period, zone, headline figures), contents with page numbers, an omitted list, a running band and page X of Y, Hebrew RTL first with numbers isolated, embedded fonts, no Home Assistant branding; the monthly delivery e-mails the PDF (setting: on for a delivery first set up from 2.64.0, off for one stored by 2.63; the month's signed recording certificate goes along only behind its own switch, off by default and turned on only by a reports.building holder, when RECORDING-CERT-2650 is in the build (the month waits up to 6 h for the final certificate, then decides once for all recipients); text alone with the reason when it cannot be attached) through the existing outgoing-mail channel (password only in its secret file, never in logs or audit) to chosen people who may read the report (their own e-mail) and the notification addresses, deduplicated; day and time in the site zone, UTC inside, DST-safe; retry 5/20/60 minutes then failed; a delivery log with a manual retry (unknown outcome only on request); a send-test-now button (rate-limited, never in the ledger); audited without addresses; module and delivery off by default. Scope: docs/changes/MONTHLY-REPORT-EMAIL-2650.md; empty sections are left out and named in one line at the end (owner 13.12); target 2.64.0 (combined release).

## Deliverables
- Branch pilot/MONTHLY-REPORT-EMAIL-2650, change note docs/changes/MONTHLY-REPORT-EMAIL-2650.md, evidence docs/evidence/MONTHLY-REPORT-EMAIL-2650/, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
