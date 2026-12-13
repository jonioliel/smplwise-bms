# SW-TOGGLE-LTR-2640 — Shared switch: the ON knob stays inside the track in the English (LTR) interface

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
- **R-SW-TOGGLE-LTR-2640-1 / AT-SW-TOGGLE-LTR-2640-1:** In the English interface (html dir=ltr) an ON sw-toggle draws its knob inside the track at the right end, in the regular size (18 px travel), the compact size (size="sm", 14 px) and the Arx Soft skin's 51 x 31 switch (20 px); the LTR rules read the host's own direction (:dir(ltr)) instead of :host-context([dir='ltr'][checked]), which never matched because [checked] is on the host; a switch follows its nearest dir (an English block in a Hebrew page, a Hebrew block in an English page); every Hebrew (RTL) rule and transform is unchanged (-18 / -14 / -20 px), so Hebrew stays pixel-identical. The area quick sheet's English drawer rule reads :host([mode='drawer']:dir(ltr)) instead of the dead :host-context([dir='ltr']) :host(...), so Safari and Firefox keep the rule and its data-ltr fallback; no :host-context() in frontend/src puts a direction beside a host attribute or a :host after it. The twelve LTR overrides written with the valid but Chromium-only :host-context([dir='ltr']) (the two hand-built switches, the status chevrons, the tree arrows, the automation select arrow and the accent bars) read :host(:dir(ltr)), so Safari and Firefox draw them too; no :host-context([dir=...]) remains in frontend/src outside an allow-list (sw-icon's any-ancestor chevron rule, which has its own fallback). The page's scheme and skin reach the calendars (dark hues), sw-plan-3d (chip fields) and sw-wall (bubble corners) through data-page-theme / data-page-skin on the host, mirrored from <html> by PageLookController, instead of :host-context(html[...]); no :host-context() remains in frontend/src except sw-icon's chevron rule. Chrome draws the same in every scheme and skin. Change note docs/changes/SW-TOGGLE-LTR-2640.md.

## Deliverables
- Branch pilot/SW-TOGGLE-LTR-2640 (from release/2632-all), change note docs/changes/SW-TOGGLE-LTR-2640.md, tests frontend/tests/unit-sw-toggle-ltr-2640.spec.ts and frontend/tests/evidence-sw-toggle-ltr-2640.spec.ts (helper tests/helpers/toggle-knob.ts), shots docs/evidence/SW-TOGGLE-LTR-2640/; follow-up tests frontend/tests/unit-host-context-guard-2640.spec.ts (node) and frontend/tests/unit-host-dir-rules-2640.spec.ts (page; helper tests/helpers/dir-rules-2640.ts); follow-up 2: frontend/src/design/page-look.ts (PageLookController), tests frontend/tests/unit-page-look-2640.spec.ts (node) and frontend/tests/unit-page-look-css-2640.spec.ts (page)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
