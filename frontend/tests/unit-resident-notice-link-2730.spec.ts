import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { noticeAddress } from '../src/resident/base';
import { SavedState } from '../src/resident/store';
import { WORDS } from '../src/resident/text';

// TENANTS-PRIVACY-NOTICE-LINK-2730: the privacy notice link on the residents' first screen - read only in the one safe shape (https,
// bounded), built into a link in one place, absent when the gate sends none. Node only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-notice-link-2730.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(HERE, '..', 'src', 'resident');
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const GOOD = 'https://notice.example.test/privacy?lang=he#top';

test('noticeAddress: an https address of at most 200 characters, nothing else', () => {
  expect(noticeAddress(GOOD)).toBe(GOOD);
  const longest = 'https://n.example.test/' + 'a'.repeat(200 - 'https://n.example.test/'.length);
  expect(noticeAddress(longest)).toBe(longest);
  expect(noticeAddress(longest + 'a')).toBeNull();
  for (const bad of ['', 'http://n.example.test/p', 'javascript:alert(1)', 'data:text/html,x', '//n.example.test/p', 'n.example.test/p', 'https://',
    'https://n.example.test/a b', 'https://u:p@n.example.test/', 'https://n.example.test/<x>', 'https://n.example.test/"x', 'HTTPS://n.example.test/p',
    'https://n.example.test/\u202e', 'https://n.example.test/\n', null, undefined, 5, {}]) {
    expect(noticeAddress(bad), String(bad)).toBeNull();
  }
});

test('a saved face keeps the notice link only when it is a safe address; a face without one has none', () => {
  const map = new Map<string, string>();
  const st = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
  const base = { building: 'B', organization: 'O', kind: 'residential', lang: 'he' };
  const s = new SavedState(st);
  s.patch({ link: LINK, face: { ...base, privacy_notice_url: GOOD } });
  expect(new SavedState(st).read().face?.privacy_notice_url).toBe(GOOD);
  const key = [...map.keys()][0];
  for (const bad of ['', 'http://n.example.test/p', 'javascript:alert(1)']) {
    const raw = JSON.parse(map.get(key)!) as { face: Record<string, unknown> };
    raw.face.privacy_notice_url = bad;
    map.set(key, JSON.stringify(raw));
    expect(new SavedState(st).read().face?.privacy_notice_url, bad).toBeUndefined();
  }
});

test('the words exist in both languages, and the page builds the link in dom.ts only, from the checked address', () => {
  expect(WORDS.privacyNotice.he).toBe('הודעת פרטיות');
  expect(WORDS.privacyNotice.en).toBe('Privacy notice');
  const dom = readFileSync(path.join(RES, 'dom.ts'), 'utf8');
  expect(dom).toMatch(/noticeAddress\(/);
  expect(dom).toMatch(/noopener noreferrer/);
  const app = readFileSync(path.join(RES, 'app.ts'), 'utf8');
  expect(app).toMatch(/noticeLink\(/);
  expect(app).not.toMatch(/h\(['"]a['"]|createElement\(['"]a['"]\)|\.href\s*=/);
});
