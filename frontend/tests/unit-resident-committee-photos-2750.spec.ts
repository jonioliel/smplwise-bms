import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GateClient } from '../src/resident/api';
import { COMMITTEE_WORDS, photoPath } from '../src/resident/committee-mode';

// TENANTS-COMMITTEE-PHOTOS-PHONE-2750: committee mode shows the photo attached to a committee inquiry in the conversation. Node only: the
// gate client's picture door (bytes with the session header - an <img> cannot carry it), the one address committee mode asks a photo
// from (the committee photo route of the conversation on the screen, never the resident's own route, never another inquiry), and the
// source guards (the picture comes from an object URL this part made and revokes; nothing of it is kept).
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-photos-2750.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(HERE, '../src/resident');
const src = (name: string): string => readFileSync(path.join(RES, name), 'utf8');
/** A source without its comments (the guards read the code, not the words that explain it). */
const code = (name: string): string => src(name).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xd9]);

interface Call { url: string; method: string; headers: Record<string, string>; body: unknown; credentials?: string; cache?: string; redirect?: string }

function fakeGate(photo: (url: string) => Response) {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit = {}) => {
    const headers = Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]));
    calls.push({ url, method: init.method ?? 'GET', headers, body: init.body, credentials: init.credentials, cache: init.cache, redirect: init.redirect });
    if (url === '/home/api/session') return new Response(JSON.stringify({ session: 's1', expires_in: 900 }), { status: 200, headers: { 'content-type': 'application/json' } });
    return photo(url);
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

test.describe('TENANTS-COMMITTEE-PHOTOS-PHONE-2750 a committee inquiry\'s photo on the phone', () => {
  test('the gate client reads a picture as bytes with the session header, through a gate path only; a refusal is the gate\'s answer', async () => {
    const g = fakeGate((url) => (url.endsWith('/ph1')
      ? new Response(JPEG, { status: 200, headers: { 'content-type': 'image/jpeg' } })
      : new Response(JSON.stringify({ code: 'not_found' }), { status: 404, headers: { 'content-type': 'application/json' } })));
    const api = new GateClient({ prefix: 'home', fetch: g.fetchFn, link: () => LINK });
    const r = await api.image('c/inquiries/q1/photos/ph1');
    expect(r.ok).toBe(true);
    const blob = r.ok ? r.value : null;
    expect(blob).toBeInstanceOf(Blob);
    expect(blob?.type).toBe('image/jpeg');
    expect(new Uint8Array(await blob!.arrayBuffer())).toEqual(JPEG);
    const no = await api.image('c/inquiries/q1/photos/ph9');
    expect(!no.ok && no.failure).toMatchObject({ status: 404, code: 'not_found' });
    const photoCalls = g.calls.filter((c) => c.url.includes('/photos/'));
    expect(photoCalls.map((c) => `${c.method} ${c.url}`)).toEqual(['GET /home/api/c/inquiries/q1/photos/ph1', 'GET /home/api/c/inquiries/q1/photos/ph9']);
    for (const c of photoCalls) {
      expect(c.headers['x-gate-session']).toBe('s1'); // the session header, never a cookie or the address
      expect(c.body).toBeUndefined();
      expect(c.credentials).toBe('same-origin');
      expect(c.cache).toBe('no-store'); // nothing of a photo is kept by the browser's cache either
      expect(c.redirect).toBe('error');
    }
    for (const bad of ['../v1/x', 'c/inquiries/q1/photos/../x', 'c/inquiries/q1/photos/ph1?x=1', '/c/inquiries/q1/photos/ph1', 'c/inquiries/q1/photos/p.h']) {
      await expect(api.image(bad), bad).rejects.toThrow();
    }
  });

  test('committee mode asks a photo only from the committee photo route of the conversation on the screen', () => {
    expect(photoPath('q1', 'ph1')).toBe('c/inquiries/q1/photos/ph1');
    expect(photoPath('4f0c2a9e-77b1-4d55-9a3e-1c2d3e4f5a6b', 'Zx_9-k')).toBe('c/inquiries/4f0c2a9e-77b1-4d55-9a3e-1c2d3e4f5a6b/photos/Zx_9-k');
    // an id the gate would not give is never turned into an address (no other route, no other inquiry, no query)
    for (const [i, p] of [['q1', '../q2'], ['q1/photos/x', 'ph1'], ['q1', 'ph1?x'], ['', 'ph1'], ['q1', ''], ['q1', 'a'.repeat(65)], ['q1', 'ph 1']]) {
      expect(photoPath(i, p), `${i} ${p}`).toBeNull();
    }
    const c = code('committee-mode.ts');
    // one picture door, and the address it is given is the committee route built by photoPath (the resident's own route never appears)
    expect([...c.matchAll(/ctx\.api\.image\b/g)]).toHaveLength(1);
    expect([...c.matchAll(/\bphotoPath\(/g)].length).toBeGreaterThanOrEqual(2); // defined, and used to build the one address
    expect(c).toMatch(/const path = photoPath\(\w+, \w+\);[\s\S]{0,400}?ctx\.api\.image\(path, named\(\)\)/); // TENANTS-COMMITTEE-BUILDING-PICKER-2750: and the picked building
    expect(c).not.toMatch(/[`'"]inquiries\/[^`'"]*photos/);
    expect(c).toMatch(/`c\/inquiries\/\$\{[^}]+\}\/photos\/\$\{[^}]+\}`/);
  });

  test('a photo is drawn only from an object URL this part made, which it revokes; nothing of a photo is saved on the phone', () => {
    const c = code('committee-mode.ts');
    expect(c).toMatch(/URL\.createObjectURL\(/);
    expect(c).toMatch(/URL\.revokeObjectURL\(/);
    // the only `src` the part sets is the object URL (a blob: address), never an address from an answer
    const srcs = [...c.matchAll(/\.src\s*=\s*([^;\n]+)/g)].map((m) => m[1].trim());
    expect(srcs).toEqual(['url']);
    expect(c).toMatch(/url\.startsWith\('blob:'\)/);
    expect(c).not.toMatch(/\bctx\.saved\b|localStorage|sessionStorage|indexedDB|caches\.|FileReader|toDataURL/);
    // no other module of the page draws a picture from a variable address: the developer's logo (dom.ts), the committee photo and a
    // document's page (DOCUMENTS-APP-2820: documents.ts, the same rule - unit-resident-documents-2820) only
    for (const f of readdirSync(RES).filter((n) => n.endsWith('.ts'))) {
      if (f === 'dom.ts' || f === 'committee-mode.ts' || f === 'documents.ts') continue;
      expect(code(f), f).not.toMatch(/\.src\s*=|createObjectURL/);
    }
    // the sections' API carries the picture door, and the page hands the gate client's own to every section
    // (TENANTS-COMMITTEE-BUILDING-PICKER-2750: with the picked building, passed through as given; RESIDENT-SAME-PERSON-2780: through the
    // sections' one door, with the device the page is drawn for)
    expect(code('registry.ts')).toMatch(/image\(path: string, building\?: string\): Promise<Result<Blob>>/);
    expect(code('app.ts')).toMatch(/image: \(p, b\) => ask\(\(\) => api\.image\(p, b, id\)\)/);
  });

  test('the photo words are there in Hebrew and English', () => {
    const W = COMMITTEE_WORDS as Record<string, { he: string; en: string }>;
    for (const k of ['photoOpen', 'photoTitle', 'photoAlt', 'photoClose', 'photoLoading', 'photoFailed']) {
      expect(W[k], k).toBeTruthy();
      expect(W[k].he.trim(), k).not.toBe('');
      expect(W[k].en.trim(), k).not.toBe('');
      expect(W[k].en, k).not.toMatch(/[֐-׿]/);
      expect(W[k].he, k).toMatch(/[֐-׿]/);
    }
  });
});
