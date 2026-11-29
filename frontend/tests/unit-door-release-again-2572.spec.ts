import { expect, test } from '@playwright/test';
import { incidentLive, releaseAgain } from '../src/door-windows/logic';
import type { Incident } from '../src/api/door-windows';

/** FIX-WA3-2572 (WA3-02): which incident offers "release again" (pure logic; the server decides and checks everything again). */
const base = {
  id: 'i1', kind: 'lock_secure', kind_label: 'lock', drill: false, state: 'released_partial', scope_type: 'installation', scope_id: '*', scope_name: 'all',
  requested_at: '2026-11-29T08:00:00Z', released_at: '2026-11-29T08:10:00Z', reason: '', counts: { total: 2, ok: 2, failed: 0, unknown: 0 },
  first_sent_ms: null, last_sent_ms: null, superseded_by: null, can_release: true, held_doors: 1, foreign_paused: [],
} as unknown as Incident;

test('a partly released incident with a held door', () => {
  expect(releaseAgain(base)).toBe(true);
  expect(incidentLive(base)).toBe(false);
});

test('never a drill, a fully released or a live incident, or one with no held door', () => {
  expect(releaseAgain({ ...base, drill: true })).toBe(false);
  expect(releaseAgain({ ...base, state: 'released' })).toBe(false);
  expect(releaseAgain({ ...base, state: 'in_effect' })).toBe(false);
  expect(releaseAgain({ ...base, held_doors: 0 })).toBe(false);
  expect(releaseAgain({ ...base, held_doors: undefined })).toBe(false);
  expect(releaseAgain(null)).toBe(false);
  expect(releaseAgain(undefined)).toBe(false);
});
