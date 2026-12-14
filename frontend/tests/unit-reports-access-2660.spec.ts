import { test, expect } from '@playwright/test';
import { ALL_CAPABILITIES } from '../src/api/capabilities';
import { applyCapabilities, needsOfSegments } from '../src/shell/nav-capabilities';
import {
  INSTALLATION_ONLY_HREFS, RECORDING_CERTS_HREF, TAB_PERMISSIONS, TICKETS_TABS, applyInfraInsights, applyTicketsHidden, crumbsOf, ticketsPageOf, ticketsPageTabs, ticketsSectionOf, visibleAreas, visibleTabs, type Can,
} from '../src/shell/nav';
import { demoSummary } from '../src/api/handover-demo';
import type { RouteState } from '../src/router';

// REPORTS-ACCESS-2660 (docs/changes/REPORTS-ACCESS-2660.md), node only: who is offered the page of the monthly recording certificates
// (סקירה ודוחות › תעודות הקלטה, `#/tickets/recordings`). It needs reports.building AT THE INSTALLATION, as every route behind it
// (tests/test_reports_access_2660.py); a holder for one site is offered nothing that the server then refuses.
//   npx playwright test -c playwright.unit.config.ts tests/unit-reports-access-2660.spec.ts

/** what a session holds: `installation` = at the installation, `any` = at any scope (a site, a floor) */
const session = (installation: string[], any: string[] = installation): Can => (p, installationOnly) => (installationOnly ? installation : [...installation, ...any]).includes(p);
const pages = (can: Can, api = true) => ticketsPageTabs('reports', api, can).map((t) => t.id);
const route = (hash: string): RouteState => ({ mode: hash.split('/')[1], segments: hash.split('/').slice(1), params: new URLSearchParams(), raw: hash }) as unknown as RouteState;

test.beforeEach(() => applyTicketsHidden({ 'tickets.enabled': 'true' }));
test.afterEach(() => {
  applyTicketsHidden(null);
  applyCapabilities(null);
  applyInfraInsights({ report: false, doors: false, waste: false });
});

test('the certificates page is offered to a building-report reader of the installation, and to nobody else', () => {
  expect(TAB_PERMISSIONS[RECORDING_CERTS_HREF]).toEqual(['reports.building']);
  expect(INSTALLATION_ONLY_HREFS.has(RECORDING_CERTS_HREF)).toBe(true);
  // a reader of the reports and nothing else: the section and the page, and the service-management area on the rail for it
  const reader = session(['reports.building']);
  expect(pages(reader)).toEqual(['recordings']);
  expect(visibleTabs(TICKETS_TABS, true, reader).map((s) => [s.id, s.href])).toEqual([['reports', RECORDING_CERTS_HREF]]);
  expect(visibleAreas(true, reader).find((a) => a.id === 'tickets')?.href).toBe(RECORDING_CERTS_HREF);
  // beside the building report once that part is on
  applyInfraInsights({ report: true, doors: false, waste: false });
  expect(pages(reader)).toEqual(['reports', 'recordings']);
  // refused: an operator, a manager of requests, and the same right held for one site only
  expect(pages(session(['video.live', 'video.playback', 'map.read']))).toEqual([]);
  expect(pages(session(['tickets.view', 'tickets.manage']))).toEqual(['overview']);
  expect(pages(session([], ['reports.building']))).not.toContain('recordings');
});

test('no page without a recorder, without the module, or in the static demo', () => {
  const reader = session(['reports.building']);
  expect(needsOfSegments(['tickets', 'recordings'])).toEqual(['nvr']);
  expect(needsOfSegments(['tickets', 'reports', 'building'])).toEqual([]);
  applyCapabilities({ ...ALL_CAPABILITIES, nvr: false, playback: false, events_recorder: false });
  expect(pages(reader)).toEqual([]);
  applyCapabilities(null);
  expect(pages(() => true, false), 'the demo has no certificates').toEqual(['overview', 'reports']);
  applyTicketsHidden({ 'tickets.enabled': 'false' });
  expect(pages(reader)).toEqual([]);
});

test('the address names its page, its section and its crumbs', () => {
  const r = route('#/tickets/recordings');
  expect(ticketsSectionOf(r)).toBe('reports');
  expect(ticketsPageOf(r)).toBe('recordings');
  expect(crumbsOf(r, true).slice(1)).toEqual(['סקירה ודוחות', 'תעודות הקלטה']);
});

test('the handover demo carries a last report, as the server answers it', () => {
  expect(demoSummary().last_report).toEqual({ at: expect.stringMatching(/Z$/), copy: 'installer', lang: 'he' });
});
