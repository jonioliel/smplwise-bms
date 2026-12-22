import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GateClient } from '../src/resident/api';
import { COMMITTEE_WORDS, pickedOf } from '../src/resident/committee-mode';

// TENANTS-COMMITTEE-BUILDING-PICKER-2750: a phone whose number is a committee member in two or more buildings picks the building in
// committee mode, and every committee request names it (`X-Gate-Committee`; the gate checks the membership in that building on every
// request). Node only: the gate client names a building only when asked and only on a committee route; which building the part uses
// (the picked one while the gate still lists it, else the first); the source guards (each of the part's three gate doors names it).
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-picker-2750.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(HERE, '../src/resident');
/** A source without its comments (the guards read the code, not the words that explain it). */
const code = (name: string): string => readFileSync(path.join(RES, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';

interface Call { url: string; method: string; headers: Record<string, string> }

function fakeGate() {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit = {}) => {
    const headers = Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]));
    calls.push({ url, method: init.method ?? 'GET', headers });
    if (url === '/home/api/session') return new Response(JSON.stringify({ session: 's1', expires_in: 900 }), { status: 200, headers: { 'content-type': 'application/json' } });
    if (url.includes('/photos/')) return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

const B = (id: string, state: 'on' | 'ask' | 'pending' = 'on') => ({ id, name: `בניין ${id}`, state, capacity: 'member' as const,
  can: { inquiries: true, messages: true, payments: false, schedules: false } });

test.describe('TENANTS-COMMITTEE-BUILDING-PICKER-2750 the picked building on every committee request', () => {
  test('the gate client names the building only when asked, only on a committee route, only an id of the gate\'s shape', async () => {
    const g = fakeGate();
    const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => LINK });
    await api.get('c/home', 'b1');
    await api.get('c/inquiries');
    await api.send('POST', 'c/device', {}, 'b2');
    await api.image('c/inquiries/q1/photos/ph1', 'b2');
    await api.me();
    const gate = g.calls.filter((c) => c.url !== '/home/api/session');
    expect(gate.map((c) => `${c.method} ${c.url} ${c.headers['x-gate-committee'] ?? '-'}`)).toEqual([
      'GET /home/api/c/home b1', 'GET /home/api/c/inquiries -', 'POST /home/api/c/device b2', 'GET /home/api/c/inquiries/q1/photos/ph1 b2',
      'GET /home/api/me -']);
    for (const c of gate) expect(c.headers['x-gate-session']).toBe('s1');
    // never on a route of the resident's own, never an id the gate would not give
    await expect(api.get('inquiries', 'b1')).rejects.toThrow();
    await expect(api.send('POST', 'charges/x/report', {}, 'b1')).rejects.toThrow();
    for (const bad of ['', 'b 1', '../b1', 'b1,b2', 'b.1', 'a'.repeat(65), 'בניין']) {
      await expect(api.get('c/home', bad), bad).rejects.toThrow();
    }
    expect(g.calls.filter((c) => c.url !== '/home/api/session')).toHaveLength(5); // a refused name sends nothing
  });

  test('the part uses the picked building while the gate lists it, else the first; none when the gate lists none', () => {
    expect(pickedOf(undefined, '')).toBeNull();
    expect(pickedOf([], 'b1')).toBeNull();
    expect(pickedOf([B('b1')], '')?.id).toBe('b1');
    expect(pickedOf([B('b1'), B('b2', 'ask')], 'b2')?.id).toBe('b2');
    expect(pickedOf([B('b1'), B('b2')], 'b9')?.id).toBe('b1'); // a membership that ended: its building is gone, the first one is used
  });

  test('each of the part\'s three gate doors names the picked building; the page keeps it in memory only', () => {
    const c = code('committee-mode.ts');
    const doors = [...c.matchAll(/ctx\.api\.(get|send|image)\b(?:<[^>]*>)?\(([^;]*?)\)\.then|await ctx\.api\.(send)(?:<[^>]*>)?\(([^;]*?)\);/g)];
    expect(doors).toHaveLength(3);
    for (const d of doors) expect(d[2] ?? d[4], d[0]).toMatch(/,\s*named\(\)$/);
    expect(c).toMatch(/function named\(\): string \| undefined \{\s*return picked \|\| undefined;\s*\}/);
    expect(c).not.toMatch(/\bctx\.saved\b|localStorage|sessionStorage|indexedDB/);
    // the entry passes the building through, as given
    expect(code('app.ts')).toMatch(
      /get: \(p, b\) => ask\(\(\) => api\.get\(p, b, id\)\), send: \(m, p, body, b\) => ask\(\(\) => api\.send\(m, p, body, b, id\)\), image: \(p, b\) => ask\(\(\) => api\.image\(p, b, id\)\)/, // RESIDENT-SAME-PERSON-2780: with its device
    );
    expect(code('registry.ts')).toMatch(/get<T>\(path: string, building\?: string\): Promise<Result<T>>;/);
  });

  test('the picker\'s name has Hebrew and English', () => {
    const w = (COMMITTEE_WORDS as Record<string, { he: string; en: string } | undefined>).building;
    expect(w?.he.trim()).toBeTruthy();
    expect(w?.en.trim()).toBeTruthy();
  });
});
