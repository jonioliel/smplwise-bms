import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  BULK_MAX, PRESSES, buttonLabel, buttonOf, deleteMany, emitBlock, parseTrigger, pressLabel, pressOf, restoreMany, subtypeFor, typeFor,
  type AutomationsAdapter, type Block, type Item, type ModelContext,
} from '../src/api/automations';
import { resetAutomationsMock } from '../src/api/automations-mock';
import { en as apiEn } from '../src/i18n/lang/en/i18n/msg/api-automation';
import { en as automationEn } from '../src/i18n/lang/en/i18n/msg/automation';
import { en as devicesEn } from '../src/i18n/lang/en/i18n/msg/devices';
import { en as componentsEn } from '../src/i18n/lang/en/i18n/msg/components';

// AUTOMATION-HA2612-2590 (Home Assistant 2026.12): the builder's new presses (triple, quadruple, release after hold), every other press a
// device reports (its own word kept), named buttons (`turn_on`); and the bulk delete / restore-all of the automations list.
// Node only (playwright.unit.config.ts).

const ON: ModelContext = { wallButtons: true, deviceName: (id) => (id === 'dev_living' ? 'מפסק סלון' : null) };
const dev = (type: string, subtype: string, extra: Record<string, unknown> = {}) => ({ trigger: 'device', device_id: 'dev_living', domain: 'zha', type, subtype, ...extra });
const src = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('the new presses: triple, quadruple and release after hold are typed and change within their family', () => {
  expect(PRESSES).toEqual(['short', 'double', 'triple', 'quadruple', 'long', 'release']);
  expect([pressOf('remote_button_triple_press'), pressOf('remote_button_quadruple_press'), pressOf('remote_button_long_release'), pressOf('triple'), pressOf('button_long_release')])
    .toEqual(['triple', 'quadruple', 'release', 'triple', 'release']);
  const b = parseTrigger(dev('remote_button_triple_press', 'button_2', { id: 't' }), ON);
  expect(b.kind).toBe('typed');
  expect(b).toMatchObject({ type: 'button', button: 2, press: 'triple' });
  expect((b as { sentence: string }).sentence).toContain('לחיצה משולשת');
  expect(emitBlock({ ...b, press: 'quadruple' } as Block, 'trigger', ON)).toMatchObject({ type: 'remote_button_quadruple_press', subtype: 'button_2' });
  expect(emitBlock({ ...b, press: 'release' } as Block, 'trigger', ON)).toMatchObject({ type: 'remote_button_long_release', subtype: 'button_2' });
  // a family keeps only the presses its integration has: Shelly has a triple, no quadruple and no release
  expect([typeFor('single', 'triple'), typeFor('single', 'quadruple'), typeFor('single', 'release')]).toEqual(['triple', null, null]);
  expect(pressLabel('release')).toBe('שחרור אחרי החזקה');
});

test('any other press the device reports is typed with its own word; a named button keeps its subtype', () => {
  const q = parseTrigger(dev('remote_button_quintuple_press', 'button_1'), ON);
  expect(q).toMatchObject({ kind: 'typed', press: 'other', ha_type: 'remote_button_quintuple_press' });
  expect(emitBlock(q as Block, 'trigger', ON)).toEqual(dev('remote_button_quintuple_press', 'button_1'));
  expect(pressLabel('other', 'remote_button_quintuple_press')).toBe('לחיצה חמש פעמים');
  expect(pressLabel('other', 'vendor_click_9x')).toBe('vendor_click_9x'); // unknown: the word itself

  const n = parseTrigger(dev('remote_button_short_press', 'turn_on'), ON);
  expect(n).toMatchObject({ kind: 'typed', button: null, press: 'short' });
  expect((n as { sentence: string }).sentence).toContain('הדלקה');
  expect(emitBlock({ ...n, press: 'long' } as Block, 'trigger', ON)).toEqual(dev('remote_button_long_press', 'turn_on'));
  expect([buttonOf('turn_on'), subtypeFor('turn_on', null), subtypeFor('button_1', null), buttonLabel('dim_up'), buttonLabel('weird_key')]).toEqual([null, 'turn_on', null, 'הגברה', 'weird_key']);
});

test('what is not a press stays locked, and saved automations keep working as they were', () => {
  for (const raw of [dev('device_offline', 'device_offline'), dev('remote_button_short_press', 'button_99'), dev('remote_button_short_press', '{{ x }}'), { trigger: 'device', device_id: 'x', domain: 'wall_switch', type: 'button_1_short' }]) {
    expect(parseTrigger(raw, ON).kind).toBe('locked');
  }
  expect(parseTrigger(dev('remote_button_triple_press', 'button_1'), {}).kind).toBe('locked'); // the wall-buttons switch still decides
  for (const [type, press] of [['remote_button_short_press', 'short'], ['remote_button_double_press', 'double'], ['remote_button_long_press', 'long'], ['single_push', 'short']] as const) {
    const raw = dev(type, 'button_3', { id: 'keep', metadata: {} });
    const b = parseTrigger(raw, ON);
    expect(b).toMatchObject({ kind: 'typed', button: 3, press });
    expect(emitBlock(b as Block, 'trigger', ON)).toEqual(raw);
  }
});

const can = { edit: true, code_view: false, toggle: true, run: true, delete: true, copy: true };
const item = (id: string, revision: string | null, extra: Partial<Item> = {}) => ({ kind: 'automation', id, name: `n-${id}`, revision, can, ...extra }) as Item;

test('deleteMany: 25 a request, every refused item reported with its reason - never dropped', async () => {
  const calls: number[] = [];
  const api: Pick<AutomationsAdapter, 'bulkDelete'> = {
    bulkDelete: async (body) => {
      calls.push(body.items.length);
      expect(body.confirm).toBe(true);
      if (body.items.some((i) => i.id === 'boom')) throw new Error('network');
      return {
        results: body.items.map((i) => (i.id === 'locked' ? { kind: i.kind, id: i.id, ok: false, error: 'forbidden', message: 'אין הרשאה' } : { kind: i.kind, id: i.id, ok: true, trash_id: `t-${i.id}`, expires_at: '2026-12-31T00:00:00Z' })),
        deleted: 0, skipped: 0,
      };
    },
  };
  const many = Array.from({ length: BULK_MAX + 3 }, (_v, i) => item(`a${i}`, 'r1'));
  const r = await deleteMany(api, [...many, item('locked', 'r1'), item('norev', null)]);
  expect(calls).toEqual([BULK_MAX, 4]);
  expect(r.done).toBe(BULK_MAX + 3);
  expect(r.skipped.map((x) => [x.id, x.error, x.name])).toEqual([['norev', 'not_editable', 'n-norev'], ['locked', 'forbidden', 'n-locked']]);
  expect(r.skipped.every((x) => !!x.message)).toBe(true);
  // a request that fails as a whole reports each of its items
  const f = await deleteMany(api, [item('ok1', 'r1'), item('boom', 'r1')]);
  expect(f.done).toBe(0);
  expect(f.skipped.map((x) => x.id)).toEqual(['ok1', 'boom']);
});

test('the demo store: bulk delete to the recycle bin, a stale item skipped, then restore all - back switched off', async () => {
  const m = resetAutomationsMock();
  const list = (await m.list({ kind: 'automation' })).items.filter((i) => i.can.delete && i.revision).slice(0, 3);
  expect(list.length).toBe(3);
  const stale = { ...list[2], revision: 'stale-revision' };
  const r = await deleteMany(m, [list[0], list[1], stale]);
  expect(r.done).toBe(2);
  expect(r.skipped.map((x) => x.id)).toEqual([stale.id]);
  const trash = await m.trash();
  const ours = trash.filter((t) => r.rows.some((x) => x.ok && x.trash_id === t.trash_id));
  expect(ours.length).toBe(2);
  const back = await restoreMany(m, ours);
  expect(back.done).toBe(2);
  expect(back.skipped).toEqual([]);
  const after = (await m.list({ kind: 'automation' })).items;
  for (const id of [list[0].id, list[1].id]) expect(after.find((i) => i.id === id)?.state).toBe('off');
  // a trash id that is gone is reported, not dropped
  const again = await restoreMany(m, [{ trash_id: ours[0].trash_id, name: ours[0].name }]);
  expect(again.done).toBe(0);
  expect(again.skipped[0]).toMatchObject({ trash_id: ours[0].trash_id, ok: false, name: ours[0].name });
});

test('the screens: selection in the list, the confirmation lists the skipped, restore-all in the recycle bin; English texts', () => {
  const screen = src('../src/screens/devices-automations.ts');
  const row = src('../src/components/sw-automation-row.ts');
  const card = src('../src/components/sw-automation-card.ts');
  const drawer = src('../src/screens/automation-drawer.ts');
  expect(screen).toContain('data-bulk-start');
  expect(screen).toMatch(/selectBar\(\)[^]*?data-bulk-delete[^]*?data-bulk-cancel/);
  expect(screen).toMatch(/blocked = items\.filter\(\(i\) => !i\.can\.delete\)[^]*?data-bulk-blocked/);
  expect(screen).toMatch(/bulkDelete\(\)[^]*?deleteMany\(autoApi\(\), items\)[^]*?r\.skipped\.length[^]*?this\.bulkReport =/);
  expect(screen).toContain('data-bulk-skipped');
  // the names lists of both bulk dialogs are paged with sw-pager, never a scrolling list (owner rule: control screens never scroll)
  expect(screen).toMatch(/private bulkList\([^]*?pageSlice\(rows, page, per\)[^]*?<sw-pager/);
  const bulkCss = /\.bulklist \{[^}]*\}/.exec(screen)?.[0] ?? '';
  expect(bulkCss).not.toBe('');
  expect(bulkCss).not.toMatch(/overflow|max-block-size/);
  for (const c of [row, card]) {
    expect(c).toMatch(/@property\(\{ type: Boolean \}\) selecting = false;/);
    expect(c).toContain("this.fire('select', { item: this.item, selected })");
    expect(c).toContain('hasMenu && !sel');
  }
  expect(drawer).toMatch(/restoreAllRows\(\)[^]*?restoreMany\(autoApi\(\), rows\)[^]*?this\.restoreSkipped =/);
  expect(drawer).toContain('data-trash-restore-all');
  expect(apiEn['לחיצה משולשת']).toBe('Triple press');
  expect(apiEn['לחיצה מרובעת']).toBe('Quadruple press');
  expect(apiEn['שחרור אחרי החזקה']).toBe('Release after hold');
  expect(devicesEn['מחק נבחרים']).toBe('Delete selected');
  expect(automationEn['שחזר הכל']).toBe('Restore all');
  expect(componentsEn['בחירה']).toBe('Select');
});
