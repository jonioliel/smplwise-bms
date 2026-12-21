import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/resident/sections';
import { COMMITTEE_WORDS, backToText, limitOf } from '../src/resident/committee-mode';
import { MAX_TABS, sections, tabsFor } from '../src/resident/registry';
import { SavedState, STORE_KEY } from '../src/resident/store';
import { failureOf, type Me } from '../src/resident/api';

// TENANTS-COMMITTEE-MODE-2740: committee mode of the residents' page (src/resident/section-committee.ts registers the tab, the screens are
// the separate part src/resident/committee-mode.ts), Node only: the tab, what is never saved, and the source guards that keep committee
// mode out of the main bundle and off the phone's storage.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-2740.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(HERE, '../src/resident');
const src = (name: string): string => readFileSync(path.join(RES, name), 'utf8');
/** A source without its comments (the guards read the code, not the words that explain it). */
const code = (name: string): string => src(name).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

const SEAT = { state: 'on', capacity: 'chair', can: { inquiries: true, messages: true, payments: true, schedules: false } } as const;
const me = (features: string[], committee: Me['committee'] = null): Me => ({
  device: { id: 'd1', kind: 'browser', label: 'x', paired_at: '2026-12-15T09:00:00Z' },
  cards: [{ id: 'c1', name: 'דנה', role: 'committee_chair', building: 'מגדל', unit: '23', lang: 'he' }], consent: { asked: true, answer: null }, new_devices: 0,
  features, ...(committee ? { committee } : {}),
});

class FakeStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

test.describe('TENANTS-COMMITTEE-MODE-2740 committee mode on the residents\' page', () => {
  test('the committee tab needs the gate\'s committee router AND a member\'s phone; it sits before settings, five tabs at most', () => {
    const s = sections().find((x) => x.id === 'committee');
    expect(s?.feature).toBe('committee');
    expect(s?.order).toBe(40);
    const all = ['inquiries', 'payments', 'committee'];
    expect(tabsFor(me(all, SEAT), sections()).map((x) => x.id)).toEqual(['home', 'inquiries', 'payments', 'committee', 'settings']);
    expect(tabsFor(me(all, SEAT), sections())).toHaveLength(MAX_TABS);
    expect(tabsFor(me(all, { ...SEAT, state: 'ask' }), sections()).map((x) => x.id)).toContain('committee'); // asks for approval there
    expect(tabsFor(me(all), sections()).map((x) => x.id)).toEqual(['home', 'inquiries', 'payments', 'settings']); // not a member's phone
    expect(tabsFor(me(['inquiries'], SEAT), sections()).map((x) => x.id)).toEqual(['home', 'inquiries', 'settings']); // no router here
  });

  test('nothing of committee mode is saved on the phone: `me` loses committee, the committee tab is saved as home', () => {
    const st = new FakeStorage();
    const s = new SavedState(st);
    s.patch({ me: me(['committee'], SEAT), tab: 'committee' });
    const raw = st.map.get(STORE_KEY) ?? '';
    expect(raw).not.toMatch(/"committee"\s*:/);
    expect(raw).not.toContain('"capacity"');
    const back = new SavedState(st).read();
    expect(back.tab).toBe('home');
    expect(back.me?.committee).toBeUndefined();
    expect(back.me?.cards[0].name).toBe('דנה'); // the rest of the person is kept as before
    s.patch({ tab: 'payments' });
    expect(new SavedState(st).read().tab).toBe('payments');
  });

  test('the committee part is loaded only by a dynamic import, and nothing else imports it', () => {
    const reg = code('section-committee.ts');
    expect(reg).toMatch(/import\(\s*'\.\/committee-mode'\s*\)/);
    expect(reg).not.toMatch(/^\s*import\s[^(]*['"]\.\/committee-mode['"]/m);
    for (const f of readdirSync(RES).filter((n) => n.endsWith('.ts') && n !== 'section-committee.ts' && n !== 'committee-mode.ts')) {
      expect(code(f), f).not.toMatch(/committee-mode/);
    }
    expect(code('sections.ts')).toMatch(/import '\.\/section-committee';/);
  });

  test('the committee part keeps nothing offline, calls only the committee routes, sends no urgent flag and no style of its own file', () => {
    const c = code('committee-mode.ts');
    expect(c).not.toMatch(/\bctx\.saved\b|\.saved\.(?:read|write)|localStorage|sessionStorage|indexedDB|writePart|outbox/); // a word of the page may say "saved"; the code may not
    expect(c).not.toMatch(/\burgent\s*:|\baudience\b|\brule\s*:/); // the gate decides: the whole building, never urgent; the page cannot ask for less
    expect(c).not.toMatch(/\.css['"]/);
    expect(c).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML|style=|\.style\./);
    // one read door (load) and one write door (write) reach the gate; every address passed to them is a committee route
    expect([...c.matchAll(/ctx\.api\.(?:get|send)\b/g)]).toHaveLength(2);
    const paths = [...c.matchAll(/\b(?:load|write)(?:<[^>]*>)?\(ctx,\s*([`'][^`']*[`'])/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(8);
    for (const p of paths) expect(p, p).toMatch(/^[`']c\//);
  });

  test('a refused send that needs a new preview goes back to the text: a changed plan, a refused token, links kept out', () => {
    // re-check RM3: a 422 whose fields name the token (the membership was replaced, the gate's key changed) is not "try again" on the
    // same screen with the same token - the member previews again, as after 409 preview_changed
    expect(limitOf(failureOf(409, { code: 'preview_changed', preview: {} }))).toBe('changed');
    expect(limitOf(failureOf(422, { code: 'invalid', fields: ['token'] }))).toBe('again');
    expect(limitOf(failureOf(422, { code: 'links_not_allowed', fields: ['body'] }))).toBe('links');
    expect(limitOf(failureOf(409, { code: 'message_limit', per_day: 2 }))).toBe('limit');
    expect(limitOf(failureOf(409, { code: 'audience_empty' }))).toBe('nobody');
    expect(limitOf(failureOf(422, { code: 'invalid', fields: ['title'] }))).toBeNull(); // another field: the general failure
    expect(limitOf(failureOf(422, { code: 'invalid' }))).toBeNull();
    for (const k of ['changed', 'again', 'links'] as const) expect(backToText(k), k).toBe(true);
    for (const k of ['limit', 'nobody', null] as const) expect(backToText(k), String(k)).toBe(false);
    expect(failureOf(422, { code: 'invalid', fields: ['token', 7, null] }).fields).toEqual(['token']); // only the names a gate sends
    expect(failureOf(500, {}).fields).toBeUndefined();
  });

  test('every word of committee mode has Hebrew and English, and no word names a phone number field', () => {
    for (const [k, w] of Object.entries(COMMITTEE_WORDS)) {
      expect(w.he.trim(), k).not.toBe('');
      expect(w.en.trim(), k).not.toBe('');
      expect(`${w.he} ${w.en}`, k).not.toMatch(/\d{7,}/);
    }
  });
});
