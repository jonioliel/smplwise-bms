import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { PublicSticker, StickerList, Tag } from '../src/api/maintenance';
import { blockedBy, printable, rowsOf, sheetHtml, sheetsOf, SIZES, STICKER_CSS, stickersOn, topOf, type Row } from '../src/maintenance/stickers-model';
import { STICKER_PROBLEMS } from '../src/i18n/msg/stickers';
import { byDanger, emergencyOk, otherProblem, stickerProblem } from '../src/tickets/sticker-words';
import { PROBLEM_KEYS } from '../src/public-ticket/report/report-model';
import { REPORT_TEXT, type ReportKey } from '../src/public-ticket/report/report-text';

// REPORT-STICKER-2820: the stickers page's rules, the printed sheet and the words of the approval queue.

const S = (id: string, p: Partial<PublicSticker> = {}): PublicSticker => ({ id, name: `n${id}`, place: 'p', kind: 'elevator', url: `https://arx.example.test/t#s.${'x'.repeat(32)}`, on: true, department_id: 'd', department: 'D',
  department_active: true, category_id: null, entity_id: null, location_id: null, created_at: '', replaced_at: null, last_scan_at: null, reports_month: 0, refused: 0, ...p });
const T = (id: string, p: Partial<Tag> = {}): Tag => ({ id, token: 'tok', path: '', target_kind: 'task', target_id: 't', label: '', medium: 'qr', created_at: '', revoked_at: null, last_scan_at: null, ...p });
const list = (missing: string[]): StickerList => ({ available: !missing.length, missing, items: [], departments: [], kinds: [] });
const rows = (n: number): Row[] => rowsOf(Array.from({ length: n }, (_, i) => S(String(i))), [], () => '', () => '');

test('off by the setting or the module, or an older server: the tags page stays as it was', () => {
  expect(stickersOn(null)).toBe(false);
  expect(stickersOn(list(['tickets_off']))).toBe(false);
  expect(stickersOn(list(['intake_off', 'stickers_off']))).toBe(false);
  expect(stickersOn(list([]))).toBe(true);
  expect(stickersOn(list(['address']))).toBe(true);
  expect([blockedBy([]), blockedBy(['address', 'key']), blockedBy(['intake_off', 'key'])]).toEqual([null, 'page', 'intake']);
});

test('the limits a sticker shows are the ones the server keeps', () => {
  const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf-8');
  const py = read('../../smplwise_vms/backend/smplwise/services/tickets/report_stickers.py');
  const limit = (name: string): string => new RegExp(`^${name} = (\\d+)`, 'm').exec(py)![1];
  const [hour, day] = [limit('PHONE_PER_HOUR'), limit('DRAFTS_PER_STICKER_DAY')];
  const he = `${hour} בשעה מאותו טלפון, ${day} ביום לכל מדבקה`;
  expect(read('../src/maintenance/stickers-page.ts')).toContain(`tr('${he}')`);
  expect(read('../src/i18n/lang/en/i18n/msg/stickers.ts')).toContain(`'${he}': '${hour} an hour from one phone, ${day} a day for each sticker'`);
});

test('one list: public stickers and live team tags; a dead one is never printed', () => {
  const r = rowsOf([S('1'), S('2', { on: false }), S('3', { url: null })], [T('a', { label: 'L' }), T('b', { revoked_at: 'x' }), T('c')], () => 'u', () => 'target');
  expect(r.map((x) => [x.id, x.scan, x.name, x.place])).toEqual([['1', 'all', 'n1', 'p'], ['2', 'all', 'n2', 'p'], ['3', 'all', 'n3', 'p'], ['tag:a', 'team', 'L', 'target'], ['tag:c', 'team', 'target', '']]);
  expect(r.filter(printable).map((x) => x.id)).toEqual(['1', 'tag:a', 'tag:c']);
});

test('the sheet: every size fits an A4 in millimetres, and the labels run over to the next page', () => {
  for (const z of SIZES) {
    expect(z.cols * z.w + (z.cols - 1) * 5, z.id).toBeLessThanOrEqual(200);
    expect(topOf(z), z.id).toBeGreaterThanOrEqual(5);
    expect(STICKER_CSS).toContain(`inline-size: ${z.w}mm; block-size: ${z.h}mm`);
    const per = z.cols * z.rows;
    expect([sheetsOf(per, z), sheetsOf(per + 1, z)]).toEqual([1, 2]);
    expect(sheetHtml(rows(per + 1), z, 'he').match(/class="a4"/g)).toHaveLength(2);
  }
  expect(STICKER_CSS).toContain('@page { size: A4 portrait; margin: 0; }');
});

test('the printed words: Hebrew always, English when asked, no call on a team tag, every value escaped', () => {
  const he = sheetHtml(rows(1), SIZES[0], 'he');
  expect(he).toContain('תקלה? סרקו');
  expect(he).not.toContain('Fault');
  expect(sheetHtml(rows(1), SIZES[0], 'both')).toContain('Fault? Scan');
  const team = sheetHtml(rowsOf([], [T('a', { label: '<img src=x>' })], () => 'u', () => 't'), SIZES[1], 'both');
  expect(team).not.toMatch(/סרקו|<img/);
  expect(team).toContain('&lt;img');
  expect(team).not.toMatch(/<style|style=/); // the strict policy refuses them
});

test('the queue words every problem the page can send, in the page\'s own Hebrew; an unknown one is shown as nothing', () => {
  expect(Object.keys(STICKER_PROBLEMS).sort()).toEqual([...PROBLEM_KEYS].sort());
  for (const k of PROBLEM_KEYS) expect(STICKER_PROBLEMS[k]).toBe(REPORT_TEXT.he[`p_${k}` as ReportKey]);
  expect(stickerProblem('boom')).toBe('');
});

test('a report that speaks of danger is read first; an older server says nothing and the order stays', () => {
  expect(byDanger([{ id: 1 }, { id: 2, danger: true }, { id: 3, danger: false }, { id: 4, danger: true }] as { id: number; danger?: boolean }[]).map((r) => r.id)).toEqual([2, 4, 1, 3]);
  expect(byDanger([{ id: 1 }, { id: 2 }] as { id: number; danger?: boolean }[]).map((r) => r.id)).toEqual([1, 2]);
});

test('a report of another problem in the draft says so, also when it has no words of its own', () => {
  expect(otherProblem({ problem: 'between' }, 'noise')).toBe('נעצרת בין קומות');
  expect(otherProblem({ problem: 'noise' }, 'noise')).toBe('');
  expect(otherProblem({}, 'noise')).toBe('');
  expect(otherProblem({ problem: 'newer_key' }, 'noise')).toBe('משהו אחר'); // a key of a newer server is never silent
});

test('the emergency number: empty, or something a phone can dial', () => {
  for (const ok of ['', '03-555 0100', '+972 3 555 0100', '*1234', '100']) expect(emergencyOk(ok), ok).toBe(true);
  for (const bad of ['desk', '1', '+', 'tel:100', '03#1']) expect(emergencyOk(bad), bad).toBe(false);
});
