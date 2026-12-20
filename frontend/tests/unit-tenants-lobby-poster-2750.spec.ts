import { test, expect } from '@playwright/test';
import { posterBlocks, posterNotice, posterPdfName, qrPath, type PosterLike } from '../src/tenants/invite-logic';

// TENANTS-LOBBY-QR-2750: the pure rules of the lobby poster on the link screen (src/tenants/invite-logic.ts): what the poster line of the
// dialog says (the live poster code, or that the posters made before the link was replaced no longer work), the PDF's file name, and the
// poster's two language blocks in print order.
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-lobby-poster-2750.spec.ts
// Invented sample data only (the link value is made up; the site is example.test).

const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const URL_ = `https://res.example.test/home/d#${LINK}`;

const texts = (lang: 'he' | 'en') => ({
  title: lang === 'he' ? 'הצטרפו לדף הדיירים של הבניין' : "Join the building's residents' page",
  lead: lang === 'he' ? 'סורקים את הקוד בטלפון' : 'Scan the code with your phone',
  how: lang === 'he' ? 'איך מצטרפים' : 'How to join',
  steps: lang === 'he' ? ['אחד', 'שתיים', 'שלוש'] : ['One', 'Two', 'Three'],
  note: lang === 'he' ? 'אף אחד מההנהלה לא יבקש מכם את הקוד' : 'Nobody will ask you for the code',
  foot: lang === 'he' ? 'קוד הכרזה KMR-TWX · 19.12.2026' : 'Poster code KMR-TWX · 19.12.2026',
  privacy: lang === 'he' ? 'הודעת פרטיות:' : 'Privacy notice:',
});

const POSTER: PosterLike = {
  building: { id: 'b1', name: 'מגדל הים' }, url: URL_, site: 'res.example.test', code: 'KMR-TWX', since: '2026-12-01T08:00:00Z',
  made_at: '2026-12-19T10:00:00Z', day: '19.12.2026', privacy_notice_url: '', he: texts('he'), en: texts('en'),
};

test('no poster made yet: the line shows the live poster code only', () => {
  expect(posterNotice({ code: 'KMR-TWX', since: '2026-12-01T08:00:00Z', last_made_at: null, stale: false }))
    .toEqual({ kind: 'current', code: 'KMR-TWX', lastMade: null });
});

test('a poster made with the live link: still the live code, with when it was made', () => {
  expect(posterNotice({ code: 'KMR-TWX', since: null, last_made_at: '2026-12-18T09:00:00Z', stale: false }))
    .toEqual({ kind: 'current', code: 'KMR-TWX', lastMade: '2026-12-18T09:00:00Z' });
});

test('the last poster carries another code: the posters made before the replacement no longer work', () => {
  expect(posterNotice({ code: 'PRD-NEW', since: '2026-12-19T09:00:00Z', last_made_at: '2026-12-18T09:00:00Z', stale: true }))
    .toEqual({ kind: 'stale', code: 'PRD-NEW', lastMade: '2026-12-18T09:00:00Z' });
});

test('no link yet (or an older server without the poster line): nothing to say', () => {
  expect(posterNotice(null).kind).toBe('none');
  expect(posterNotice(undefined).kind).toBe('none');
  expect(posterNotice({ code: '', since: null, last_made_at: null, stale: false }).kind).toBe('none');
});

test('the PDF name is ASCII and never the building name', () => {
  expect(posterPdfName('KMR-TWX')).toBe('lobby-poster-KMR-TWX.pdf');
  expect(posterPdfName('מגדל"; x')).toBe('lobby-poster.pdf');
  expect(posterPdfName('')).toBe('lobby-poster.pdf');
});

test('the poster blocks: Hebrew first (right to left), then English (left to right), each with its three steps and foot', () => {
  const b = posterBlocks(POSTER);
  expect(b.map((x) => [x.lang, x.dir])).toEqual([['he', 'rtl'], ['en', 'ltr']]);
  expect(b[0].steps).toEqual(['אחד', 'שתיים', 'שלוש']);
  expect(b[1].steps).toEqual(['One', 'Two', 'Three']);
  expect(b[0].foot).toContain('KMR-TWX');
  expect(b[1].privacy).toBe('');
  const withNotice = posterBlocks({ ...POSTER, privacy_notice_url: 'https://notice.example.test/privacy' });
  expect(withNotice[0].privacy).toBe('הודעת פרטיות:');
  expect(withNotice[1].privacy).toBe('Privacy notice:');
  expect(JSON.stringify(b)).not.toContain(LINK);
});

test('the poster QR is the dialog QR: the same address, the same code', () => {
  expect(qrPath(POSTER.url)).toEqual(qrPath(URL_));
  expect(qrPath(POSTER.url).d).toMatch(/^M/);
});
