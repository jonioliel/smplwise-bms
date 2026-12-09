import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../src/i18n/lang/en/i18n/unmapped';
import { umtId } from '../src/i18n/unmapped';
import { KINDS, ROWS_PER_PAGE, UNMAPPED_HREF, addWay, applyLocal, pageOf, truncatedKinds, visibleItems, withCounts, type FoundItem, type Unmapped } from '../src/api/unmapped';
import { demoAdd, demoSetIgnored, demoUnmapped } from '../src/api/unmapped-demo';
import { buildChecklist, checklistProgress } from '../src/api/onboarding';
import { INSTALLATION_ONLY_HREFS, TAB_PERMISSIONS, UNMAPPED_SETTINGS_HREF } from '../src/shell/nav';

// UNMAPPED-2610 (Node only): the "found but not yet mapped" screen's pure parts - which "add as..." is a call from the screen and which
// opens the module (a choice is needed there), the visible rows (a kind, the ignored ones), the pages, the local update after an add /
// ignore - its words (every kind the SERVER can send, read from services/unmapped.py), the demo store, the getting-started counter
// (never part of the progress) and the shell.
//   npx playwright test -c playwright.unit.config.ts tests/unit-unmapped-2610.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY = readFileSync(path.join(HERE, '..', '..', 'smplwise_vms', 'backend', 'smplwise', 'services', 'unmapped.py'), 'utf8');
const HE_SRC = readFileSync(path.join(HERE, '..', 'src', 'i18n', 'unmapped.ts'), 'utf8');
const placeholders = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const item = (kind: string, ref: string, extra: Partial<FoundItem> = {}): FoundItem =>
  ({ key: `${kind}:${ref}`, kind, ref, name: ref, area_name: null, detail: null, suggestion: null, ignored: false, ...extra });
const docOf = (items: FoundItem[]): Unmapped => withCounts({ items, counts: [], open: 0, ignored: 0, failed: [], links: [] });

test('the kinds are the server\'s, in its order, and each has its words', () => {
  const server = PY.match(/^KINDS: tuple\[str, \.\.\.\] = \(([^)]*)\)/m)?.[1] ?? '';
  expect([...server.matchAll(/"(\w+)"/g)].map((m) => m[1])).toEqual([...KINDS]);
  for (const k of KINDS) {
    expect(umtId('k_', k)).not.toBe(k);
    const way = addWay({ kind: k, suggestion: null });
    expect(way.how === 'call' ? umtId('a_', k) : umtId('o_', k)).not.toBe(k);
  }
  for (const id of ['cameras', 'elevators', 'wall']) {
    expect(PY).toContain(`"id": "${id}"`);
    expect(umtId('link_', id)).not.toBe(id);
  }
  expect(umtId('k_', 'new_kind')).toBe('new_kind');
});

test('"add as...": meters and generators from the screen; a door only with the module\'s suggestion; an area or a unit opens the module', () => {
  expect(addWay({ kind: 'meter', suggestion: null }).how).toBe('call');
  expect(addWay({ kind: 'water_meter', suggestion: null }).how).toBe('call');
  expect(addWay({ kind: 'generator', suggestion: null }).how).toBe('call');
  expect(addWay({ kind: 'door', suggestion: { station_id: 's', relay: 1 } }).how).toBe('call');
  expect(addWay({ kind: 'door', suggestion: null })).toEqual({ how: 'open', href: '#/system/setup' });
  expect(addWay({ kind: 'device', suggestion: null })).toEqual({ how: 'open', href: '#/devices/areas/unassigned' });
  expect(addWay({ kind: 'temperature', suggestion: null })).toEqual({ how: 'open', href: '#/infra/temperature' });
});

test('visible rows, pages and the local update after an add or an ignore', () => {
  const items = [item('meter', 'a'), item('device', 'b'), item('device', 'c', { ignored: true }), item('temperature', 'd')];
  expect(visibleItems(items, 'all', false).map((i) => i.ref)).toEqual(['a', 'b', 'd']);
  expect(visibleItems(items, 'device', false).map((i) => i.ref)).toEqual(['b']);
  expect(visibleItems(items, 'all', true).map((i) => i.ref)).toEqual(['c']);
  expect(ROWS_PER_PAGE).toBe(8);
  expect(pageOf(Array.from({ length: 17 }, (_, i) => i), 3, ROWS_PER_PAGE)).toEqual({ rows: [16], page: 3, pages: 3 });
  expect(pageOf([], 4, ROWS_PER_PAGE)).toEqual({ rows: [], page: 1, pages: 1 });
  const doc = docOf(items);
  expect([doc.open, doc.ignored]).toEqual([3, 1]);
  const added = applyLocal(doc, ['meter:a'], 'added');
  expect(added.items.map((i) => i.ref)).toEqual(['b', 'c', 'd']);
  expect(added.counts.find((c) => c.kind === 'meter')?.open).toBe(0);
  const ignored = applyLocal(added, ['device:b'], 'ignored');
  expect([ignored.open, ignored.ignored]).toEqual([1, 2]);
  expect(applyLocal(ignored, ['device:c'], 'restored').counts.find((c) => c.kind === 'device')).toEqual({ kind: 'device', open: 1, ignored: 1, truncated: false });
});

test('the demo store: counts agree with its rows, an ignore and an add change them', () => {
  const d = demoUnmapped();
  expect(d.open).toBe(d.items.filter((i) => !i.ignored).length);
  expect(d.counts.map((c) => c.kind)).toEqual([...KINDS]);
  const target = d.items.find((i) => i.kind === 'device' && !i.ignored)!;
  demoSetIgnored([target.key], true);
  expect(demoUnmapped().open).toBe(d.open - 1);
  demoSetIgnored([target.key], false);
  const meter = d.items.find((i) => i.kind === 'meter')!;
  demoAdd(meter.key);
  expect(demoUnmapped().items.some((i) => i.key === meter.key)).toBe(false);
});

test('the getting-started list: a counter line, never part of the progress; left out when the caller does not pass it', () => {
  const base = buildChecklist(null, null);
  expect(base.some((i) => i.id === 'unmapped')).toBe(false);
  const five = buildChecklist(null, null, 5);
  const line = five.find((i) => i.id === 'unmapped')!;
  expect(line).toMatchObject({ state: 'open', optional: true, count: 5, href: UNMAPPED_HREF });
  expect(checklistProgress(five)).toEqual(checklistProgress(base));
  expect(buildChecklist(null, null, 0).find((i) => i.id === 'unmapped')).toMatchObject({ state: 'done' });
  expect(buildChecklist(null, null, 0).find((i) => i.id === 'unmapped')?.count).toBeUndefined();
  expect(buildChecklist(null, null, null).find((i) => i.id === 'unmapped')?.state).toBe('info');
  expect(five[five.length - 1].id).toBe('support');
});

test('words: every Hebrew key has its English with the same placeholders', () => {
  const heKeys = [...HE_SRC.slice(HE_SRC.indexOf('const he = {'), HE_SRC.indexOf('} as const;')).matchAll(/^ {2}(\w+): '(.*)',$/gm)];
  expect(heKeys.length).toBeGreaterThan(40);
  for (const [, key, text] of heKeys) {
    const english = (en as Record<string, string>)[key];
    expect(english, key).toBeTruthy();
    expect(placeholders(english), key).toBe(placeholders(text));
  }
  expect(Object.keys(en).sort()).toEqual(heKeys.map((m) => m[1]).sort());
});

test('the shell: system.configure at the installation', () => {
  expect(UNMAPPED_SETTINGS_HREF).toBe(UNMAPPED_HREF);
  expect(TAB_PERMISSIONS[UNMAPPED_SETTINGS_HREF]).toEqual(['system.configure']);
  expect(INSTALLATION_ONLY_HREFS.has(UNMAPPED_SETTINGS_HREF)).toBe(true);
});

test('review fix (finding 15): a cut kind keeps the full counts of the server after a local change, and says it was cut', () => {
  // the server read 205 open devices and sent the first 3 (a smaller cut here); its counts cover them all
  const items = [item('device', 'a'), item('device', 'b'), item('device', 'c'), item('meter', 'm')];
  const doc: Unmapped = {
    items, failed: [], links: [], open: 206, ignored: 0,
    counts: KINDS.map((kind) => ({ kind, open: kind === 'device' ? 205 : kind === 'meter' ? 1 : 0, ignored: 0, truncated: kind === 'device' })),
  };
  const ignored = applyLocal(doc, ['device:a'], 'ignored');
  expect(ignored.counts.find((c) => c.kind === 'device')).toEqual({ kind: 'device', open: 204, ignored: 1, truncated: true });
  expect([ignored.open, ignored.ignored]).toEqual([205, 1]);
  const added = applyLocal(ignored, ['device:b'], 'added');
  expect(added.counts.find((c) => c.kind === 'device')?.open).toBe(203);
  const restored = applyLocal(added, ['device:a'], 'restored');
  expect(restored.counts.find((c) => c.kind === 'device')).toEqual({ kind: 'device', open: 204, ignored: 0, truncated: true });
  expect(applyLocal(doc, ['device:zz'], 'ignored').counts).toEqual(doc.counts); // a key not in the list changes nothing
  expect(truncatedKinds(doc, 'all')).toEqual(['device']);
  expect(truncatedKinds(doc, 'device')).toEqual(['device']);
  expect(truncatedKinds(doc, 'meter')).toEqual([]);
  expect(en.truncated).toContain('{list}');
});
