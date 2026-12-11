import { expect, test } from '@playwright/test';
import { bannerOf, bannerSig, HIDE_MS, isHidden, levelOf, parseHidden } from '../src/shell/health-banner-logic';

// HEALTH-WARN-2620 (Node only): which health problems raise the shell's top banner and when the user's "הסתר" stops holding.
// Owner 10.12: a non-blocking warning (orange) never raises the permanent top banner unless the administrator's setting says so; a
// blocking error keeps it, with "הסתר" until the problems change or 24 hours pass.
//   npx playwright test -c playwright.unit.config.ts tests/unit-health-warn-2620.spec.ts --workers=1

const item = (id: string, status: string, level?: string) => ({ id, status, label: id, ...(level ? { level } : {}) });

test('levels: the server level wins; an older server without one is read from the status', () => {
  expect(levelOf({ status: 'warn', level: 'warning' })).toBe('warning');
  expect(levelOf({ status: 'error', level: 'error' })).toBe('error');
  expect(levelOf({ status: 'error' })).toBe('error');
  expect(levelOf({ status: 'warn' })).toBe('warning');
  expect(levelOf({ status: 'ok' })).toBe('ok');
  expect(levelOf({ status: 'off' })).toBe('ok');
  expect(levelOf({ status: 'warn', level: 'bogus' })).toBe('warning');
});

test('the owner case: a push-only recorder whose API does not answer - warnings only, no banner unless the setting is on', () => {
  const s = { items: [item('nvr_api', 'warn', 'warning'), item('discovery', 'warn', 'warning')] };
  expect(bannerOf(s, false)).toBeNull();
  const on = bannerOf(s, true)!;
  expect(on.tone).toBe('warning');
  expect(on.items.map((i) => i.id)).toEqual(['nvr_api', 'discovery']);
});

test('a blocking error raises the red banner; warnings join it only by the setting', () => {
  const s = { items: [item('nvr_api', 'warn', 'warning'), item('storage', 'error', 'error')] };
  const off = bannerOf(s, false)!;
  expect(off.tone).toBe('error');
  expect(off.items.map((i) => i.id)).toEqual(['storage']);
  const on = bannerOf(s, true)!;
  expect(on.tone).toBe('error');
  expect(on.items.map((i) => i.id)).toEqual(['storage', 'nvr_api']);
  expect(bannerOf(null, true)).toBeNull();
  expect(bannerOf({ items: [] }, true)).toBeNull();
  expect(bannerOf({ items: [item('db', 'ok', 'ok')] }, true)).toBeNull();
});

test('the signature: ids with levels, sorted, labels ignored, only the characters the server accepts', () => {
  const a = bannerSig([item('storage', 'error', 'error'), item('nvr', 'error', 'error')]);
  const b = bannerSig([{ ...item('nvr', 'error', 'error'), label: 'another wording' }, item('storage', 'error', 'error')]);
  expect(a).toBe('nvr:error|storage:error');
  expect(b).toBe(a);
  expect(bannerSig([item('nvr', 'warn', 'warning')])).not.toBe(bannerSig([item('nvr', 'error', 'error')]));
  expect(bannerSig([item('a b/ג', 'error')])).toMatch(/^[A-Za-z0-9_.:,|=-]+$/);
  expect(bannerSig(Array.from({ length: 80 }, (_, i) => item(`check_${i}`, 'error'))).length).toBeLessThanOrEqual(400);
});

test('"הסתר" holds for the same problems for under 24 hours; a change or the clock brings the banner back', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const h = { sig: 'nvr:error', at: new Date(now).toISOString() };
  expect(isHidden(h, 'nvr:error', now + 1000)).toBe(true);
  expect(isHidden(h, 'nvr:error', now + HIDE_MS - 1)).toBe(true);
  expect(isHidden(h, 'nvr:error', now + HIDE_MS)).toBe(false);
  expect(isHidden(h, 'nvr:error|storage:error', now + 1000)).toBe(false);
  expect(isHidden(h, 'nvr:error', now - 60_000)).toBe(false); // a clock moved back is not hidden
  expect(isHidden(null, 'nvr:error', now)).toBe(false);
});

test('a stored choice is read only when well formed', () => {
  expect(parseHidden({ sig: 'nvr:error', at: '2026-12-10T12:00:00Z' })).toEqual({ sig: 'nvr:error', at: '2026-12-10T12:00:00Z' });
  expect(parseHidden(null)).toBeNull();
  expect(parseHidden('x')).toBeNull();
  expect(parseHidden({ sig: 'nvr:error' })).toBeNull();
  expect(parseHidden({ sig: 'nvr:error', at: 'not a date' })).toBeNull();
  expect(parseHidden({ sig: 3, at: '2026-12-10T12:00:00Z' })).toBeNull();
});
