import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as T from '../src/resident/text';
import * as Dl from '../src/resident/download-page';
import { sumText } from '../src/resident/bills-logic';
import { chooseLang } from '../src/resident/flow';
import { COMMITTEE_WORDS } from '../src/resident/committee-mode';
import { PAY_WORDS, moneyOf } from '../src/resident/section-payments';
import { whenText } from '../src/resident/section-messages-feed';
import { SavedState } from '../src/resident/store';
import type { BuildingFace, Me } from '../src/resident/api';

// TENANTS-RESIDENT-LANG-AR-RU-2750: the residents' page in Arabic (right to left) and Russian (left to right), beside Hebrew and English,
// as languages a resident picks. The two packs (src/resident/lang-ar.ts, lang-ru.ts) are parts of their own, loaded only when picked, so
// the page's first load keeps its ceiling (44 KiB gzip since RELEASE-2750-TRAIN, tests/unit-resident-2690.spec.ts). Node only: the four languages, the ratchet
// (every { he, en } pair of the page has its Arabic and its Russian; a missing or a stale key fails), the fallback of the same direction,
// the choice kept on the device, the dates and numbers of each language, and the packs' place in a built bundle.
//   npm run build:resident && SW_RESIDENT_BUNDLE=$PWD/dist-resident npx playwright test -c playwright.unit.config.ts tests/unit-resident-lang-2750.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, '..');
const RES = path.join(FRONTEND, 'src', 'resident');
const REPO = path.resolve(FRONTEND, '..');
const PACK_FILE = /^lang-(ar|ru)\.ts$/;

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.ts$/.test(n) && !n.endsWith('.d.ts')) out.push(p);
  }
  return out;
}
/** A source without its comments (the same reading as the page's other guards). */
const code = (file: string): string =>
  readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');

// ---------------------------------------------------------------- the page's words, read from its sources

const QUOTED = String.raw`'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"`;
/** A `{ he: '...', en: '...' }` pair on one line or over several, with or without a comma after the English. */
const PAIR = new RegExp(String.raw`\{\s*he:\s*(${QUOTED})\s*,\s*en:\s*(${QUOTED})\s*,?\s*\}`, 'g');

/** The value of a quoted literal of the sources (they use \' \" \\ and \n only). */
function literal(q: string): string {
  const inner = q.slice(1, -1);
  let out = '';
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c !== '\\') {
      out += c;
      continue;
    }
    const n = inner[++i];
    out += n === 'n' ? '\n' : n === 't' ? '\t' : n;
  }
  return out;
}

interface Source { he: string; files: Set<string> }
/** Every English text of the page with its Hebrew and the files that hold it (one translation per English text). */
function pageWords(): Map<string, Source> {
  const out = new Map<string, Source>();
  for (const f of walk(RES).filter((x) => !PACK_FILE.test(path.basename(x)))) {
    for (const m of code(f).matchAll(PAIR)) {
      const he = literal(m[1]);
      const en = literal(m[2]);
      const seen = out.get(en) ?? { he, files: new Set<string>() };
      seen.files.add(path.relative(RES, f));
      out.set(en, seen);
    }
  }
  return out;
}

type Pack = Record<string, string>;
const packOf = async (lang: 'ar' | 'ru'): Promise<Pack> =>
  (lang === 'ar' ? (await import('../src/resident/lang-ar')).default : (await import('../src/resident/lang-ru')).default) as Pack;

const holes = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
/** Owner decision 2026-12-20 (option b): the languages open now, marked "preliminary translation" in their own words until a native
 * reader approves them. The page's note is a pack-only line (its English, the source of both translations: "This is a preliminary
 * translation. If something is unclear, tell the building management."), so Hebrew and English never carry it. */
const PACK_ONLY: readonly string[] = [T.NOTE];
const MARKS = { ar: 'ترجمة أولية', ru: 'предварительный перевод' } as const;
const NOTES = {
  ar: 'هذه ترجمة أولية. إذا كان هناك شيء غير واضح، يُرجى إبلاغ إدارة المبنى.',
  ru: 'Это предварительный перевод. Если что-то непонятно, сообщите управляющей компании.',
} as const;
const HEBREW = /[֐-׿]/;
const ARABIC = /[؀-ۿ]/;
const CYRILLIC = /[Ѐ-ӿ]/;
const ARABIC_INDIC_DIGIT = /[٠-٩۰-۹]/;

const me = (over: Partial<Me> = {}): Me => ({
  device: { id: 'd1', kind: 'browser', label: 'Chrome', paired_at: '2026-12-15T10:00:00Z' },
  cards: [{ id: 'c1', name: 'Rana', role: 'tenant', building: 'Tower 7', unit: '23', lang: 'he' }],
  consent: { asked: false, answer: 'yes' },
  new_devices: 0,
  features: [],
  ...over,
});

class FakeStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

test.describe('TENANTS-RESIDENT-LANG-AR-RU-2750 the residents\' page in Arabic and Russian', () => {
  test('four languages: Hebrew and Arabic right to left, English and Russian left to right; each one names itself', () => {
    expect(T.LANGS).toEqual(['he', 'en', 'ar', 'ru']);
    expect(T.RTL).toEqual({ he: true, en: false, ar: true, ru: false });
    expect(T.LANG_SELF).toEqual({ he: 'עברית', en: 'English', ar: 'العربية', ru: 'Русский' });
  });

  test('the ratchet: every word of the page has its Arabic and its Russian, with the same places; a missing or a stale key fails', async () => {
    const words = pageWords();
    expect(words.size, 'the scan reads the page\'s pairs').toBeGreaterThan(280);
    // the scan sees every pair of the tables the page builds at run time (a pair over several lines, an escaped quote)
    const runtime: T.Words[] = [...Object.values(T.WORDS), ...Object.values(COMMITTEE_WORDS), ...Object.values(PAY_WORDS)];
    const he = Dl.textTable('he');
    const en = Dl.textTable('en');
    for (const k of Dl.TEXT_KEYS) runtime.push({ he: he[k], en: en[k] });
    for (const w of runtime) expect(words.get(w.en)?.he, `the scan misses "${w.en}"`).toBeDefined();
    for (const lang of ['ar', 'ru'] as const) {
      const pack = await packOf(lang);
      const missing = [...words.keys()].filter((k) => !Object.prototype.hasOwnProperty.call(pack, k));
      expect(missing, `${lang}: words of the page with no ${lang} line (add them to src/resident/lang-${lang}.ts)`).toEqual([]);
      // a pack-only line (the note of a preliminary translation, owner decision 2026-12-20) has no Hebrew or English pair: its own test below
      const stale = Object.keys(pack).filter((k) => !words.has(k) && !PACK_ONLY.includes(k));
      expect(stale, `${lang}: lines of src/resident/lang-${lang}.ts no word of the page uses any more`).toEqual([]);
      const script = lang === 'ar' ? ARABIC : CYRILLIC;
      for (const [k, src] of words) {
        const t = pack[k];
        expect(t.trim(), `${lang}: ${k}`).not.toBe('');
        expect(t, `${lang}: ${k} (no space around)`).toBe(t.trim());
        expect(holes(t), `${lang}: the places of ${k}`).toEqual(holes(k));
        expect(HEBREW.test(t), `${lang}: Hebrew letters in ${k}`).toBe(false);
        expect(ARABIC_INDIC_DIGIT.test(t), `${lang}: Arabic-Indic digits in ${k}`).toBe(false);
        // a name kept in every language (the app's name, owner answer Q61) stays as it is; every other word is in the language's script
        if (src.he === k) expect(t, `${lang}: the name ${k}`).toBe(k);
        else expect(script.test(t), `${lang}: ${k} is not in the language's script: ${t}`).toBe(true);
      }
    }
  });

  test('the two packs are parts of their own: only text.ts loads them, by a dynamic import; they hold words and nothing else', () => {
    const textTs = code(path.join(RES, 'text.ts'));
    expect(textTs).toMatch(/import\(\s*'\.\/lang-ar'\s*\)/);
    expect(textTs).toMatch(/import\(\s*'\.\/lang-ru'\s*\)/);
    expect(textTs).not.toMatch(/^\s*import\s[^(]*['"]\.\/lang-(ar|ru)['"]/m);
    for (const f of walk(RES)) {
      const name = path.basename(f);
      if (name === 'text.ts' || PACK_FILE.test(name)) continue;
      expect(code(f), name).not.toMatch(/lang-(ar|ru)/);
    }
    for (const lang of ['ar', 'ru']) {
      const pack = code(path.join(RES, `lang-${lang}.ts`));
      expect(pack, lang).not.toMatch(/^\s*import\s(?!type\b)/m);
      expect(pack, lang).not.toMatch(/=>|\bfunction\b|\bclass\b|`/);
      expect(pack, lang).toMatch(/^export default [A-Z]+;?$/m);
    }
  });

  test('a picked language speaks once its pack is loaded; before that the words of the same direction (Arabic: Hebrew, Russian: English)', async () => {
    expect(T.text('ar', 'sendCode')).toBe(T.WORDS.sendCode.he);
    expect(T.text('ru', 'sendCode')).toBe(T.WORDS.sendCode.en);
    // the note of a preliminary translation is a pack line: none while the words on the screen are still Hebrew or English
    expect(T.preliminaryNote('ar')).toBeNull();
    expect(T.preliminaryNote('ru')).toBeNull();
    expect(await T.loadPack('he')).toBe(true);
    expect(await T.loadPack('en')).toBe(true);
    expect(await T.loadPack('ar')).toBe(true);
    expect(await T.loadPack('ru')).toBe(true);
    expect(T.text('ar', 'sendCode')).toBe('إرسال رمز');
    expect(T.text('ru', 'sendCode')).toBe('Отправить код');
    expect(T.text('ru', 'codeWrong', { n: 3 })).toBe('Код неверный. Осталось попыток: 3.');
    expect(T.text('ar', 'codeWrong', { n: 3 })).toBe('الرمز غير صحيح. المحاولات المتبقية: 3.');
    // the sections' own tables speak through the same pick: committee mode, payments, the download page
    expect(T.pick('ar', COMMITTEE_WORDS.title)).toBe('وضع اللجنة');
    expect(T.pick('ru', PAY_WORDS.tab)).toBe('Платежи');
    expect(Dl.textTable('ru').download).toBe('Скачать приложение');
    expect(Dl.text('ar', 'version', { v: '1.0.2', size: 'x' })).toBe('الإصدار 1.0.2 · x');
    // Hebrew and English never change; a word with no line falls back by direction; a key is never a property of the prototype
    expect(T.text('he', 'sendCode')).toBe('שליחת קוד');
    expect(T.text('en', 'sendCode')).toBe('Send a code');
    expect(T.pick('ar', { he: 'שלום', en: 'not a word of the page' })).toBe('שלום');
    expect(T.pick('ru', { he: 'שלום', en: 'constructor' })).toBe('constructor');
    expect(T.pick('ru', { he: 'שלום', en: '__proto__' })).toBe('__proto__');
  });

  test('owner decision 2026-12-20: the "preliminary translation" mark is shown for the flagged languages only (Arabic and Russian), in their own words; one flag per language turns it off', async () => {
    // one flag per language: both on until a native reader approves the pack; Hebrew and English have none
    expect(T.PRELIMINARY).toEqual({ ar: { preliminary: true, mark: MARKS.ar }, ru: { preliminary: true, mark: MARKS.ru } });
    expect(T.LANGS.map((l) => T.markOf(l))).toEqual([null, null, MARKS.ar, MARKS.ru]);
    // the pickers name each language in its own script, the flagged ones with their mark beside the name
    expect(T.LANGS.map((l) => T.langLabel(l))).toEqual(['עברית', 'English', `العربية · ${MARKS.ar}`, `Русский · ${MARKS.ru}`]);
    expect(ARABIC.test(MARKS.ar) && !CYRILLIC.test(MARKS.ar) && CYRILLIC.test(MARKS.ru) && !ARABIC.test(MARKS.ru)).toBe(true);

    // the page's note: a line of the language's own pack, shown only while the page speaks a flagged language
    await T.loadPack('ar');
    await T.loadPack('ru');
    expect(PACK_ONLY).toEqual(['#preliminary']);
    for (const lang of ['ar', 'ru'] as const) {
      const pack = await packOf(lang);
      expect(Object.keys(pack).filter((k) => k.startsWith('#')), `${lang}: the pack-only lines`).toEqual(PACK_ONLY);
      expect(pack[T.NOTE], `${lang}: the note`).toBe(NOTES[lang]);
      expect(HEBREW.test(NOTES[lang]) || ARABIC_INDIC_DIGIT.test(NOTES[lang])).toBe(false);
      expect((lang === 'ar' ? ARABIC : CYRILLIC).test(NOTES[lang])).toBe(true);
    }
    expect(T.LANGS.map((l) => T.preliminaryNote(l))).toEqual([null, null, NOTES.ar, NOTES.ru]);
    // no Hebrew or English line was added for it: a word of the page would be shown in Hebrew and English too
    expect(Object.values(T.WORDS).some((w) => /preliminary/i.test(w.en))).toBe(false);

    // a flag set to false (a native reader approved Russian): Russian loses its mark and its note, Arabic keeps its own
    const approved = { ...T.PRELIMINARY, ru: { ...T.PRELIMINARY.ru, preliminary: false } };
    expect(T.LANGS.map((l) => T.markOf(l, approved))).toEqual([null, null, MARKS.ar, null]);
    expect(T.langLabel('ru', approved)).toBe('Русский');
    expect(T.langLabel('ar', approved)).toBe(`العربية · ${MARKS.ar}`);
    expect(T.preliminaryNote('ru', approved)).toBeNull();
    expect(T.preliminaryNote('ar', approved)).toBe(NOTES.ar);
  });

  test('the words stay neutral in the new languages too (T1): "if this number is on the list", never "this number is not ours"', async () => {
    await T.loadPack('ar');
    await T.loadPack('ru');
    expect(T.text('ar', 'codeSentTo', { phone: '050' })).toMatch(/إذا/);
    expect(T.text('ru', 'codeSentTo', { phone: '050' })).toMatch(/^Если/);
    const banned = /غير مسجل|غير معروف|غير موجود في النظام|рег[иі]стр|неизвестн|не найден|нет в (списке|базе)/i;
    for (const lang of ['ar', 'ru'] as const) {
      for (const [k, t] of Object.entries(await packOf(lang))) expect(banned.test(t), `${lang}: ${k}`).toBe(false);
    }
  });

  test('the choice is kept on the device: the saved state keeps each of the four languages and nothing else; the resident\'s choice comes first', () => {
    const st = new FakeStorage();
    const s = new SavedState(st);
    for (const lang of T.LANGS) {
      s.patch({ lang });
      expect(new SavedState(st).read().lang, lang).toBe(lang);
    }
    s.patch({ lang: 'ar', paired: true, me: me() });
    s.forgetPersonal(); // a sign-out forgets the person, not the language
    expect(new SavedState(st).read()).toMatchObject({ lang: 'ar', me: null });
    s.patch({ lang: 'fr' as T.Lang });
    expect(new SavedState(st).read().lang).toBeNull();
    const face: BuildingFace = { building: 'B', organization: 'O', kind: 'residential', lang: 'he' };
    expect(chooseLang('ar', me(), face, ['he-IL'])).toBe('ar');
    expect(chooseLang('ru', me({ cards: [{ ...me().cards[0], lang: 'en' }] }), { ...face, lang: 'en' }, ['en-US'])).toBe('ru');
    // only the resident opens a pack language: a card, a building or a phone set to Arabic or Russian keeps the page's he / en rule
    const odd = (l: string) => l as 'he';
    expect(chooseLang(null, me({ cards: [{ ...me().cards[0], lang: odd('ar') }] }), { ...face, lang: 'ru' }, ['ar-IL', 'ru-RU'])).toBe('he');
    expect(chooseLang(null, null, null, ['ru-RU', 'en-GB'])).toBe('en');
  });

  test('dates and numbers in each language\'s own format (Arabic with the Western digits the codes and amounts use)', async () => {
    await T.loadPack('ar'); // a pack language's dates follow its words: they too wait for the pack (each test may run in a fresh worker)
    await T.loadPack('ru');
    const iso = '2026-12-19T10:05:00Z';
    expect(T.dateText('he', iso)).toMatch(/בדצמ/);
    expect(T.dateText('en', iso)).toBe('19 Dec 2026');
    expect(T.dateText('ar', iso)).toMatch(/ديسمبر/);
    expect(T.dateText('ar', iso)).toMatch(/19/);
    expect(T.dateText('ar', iso)).toMatch(/2026/);
    expect(T.dateText('ru', iso)).toMatch(/^19 дек\.? 2026/);
    expect(T.dateText('ar', iso, true)).toMatch(/ديسمبر/);
    expect(T.dateText('ru', iso, true)).toMatch(/12:05/); // the zone of the unit config (Asia/Jerusalem)
    expect(whenText('ru', iso)).toMatch(/19\.12/);
    expect(whenText('ar', iso)).toMatch(/19/);
    expect(whenText('en', iso)).toMatch(/19\/12/);
    expect(moneyOf(120050, 'ILS', 'ru')).toMatch(/^1\s200,50\s₪$/);
    expect(moneyOf(120050, 'ILS', 'ar')).toMatch(/1,200\.50/);
    expect(moneyOf(25000, 'ILS', 'ar')).toMatch(/₪/);
    for (const [lang, point] of [['ar', '.'], ['ru', ',']] as const) { // a sum of a bill has its agorot also when it is whole
      for (const [sum, whole] of [['10.00', '10'], ['60', '60'], ['0.00', '0']]) expect(sumText(lang, sum), lang).toContain(`${whole}${point}00`);
      expect(sumText(lang, '424.80'), lang).toContain(`424${point}80`);
      expect(sumText(lang, '424.80'), lang).toContain('₪');
    }
    expect(Dl.sizeText(15.25 * 1024 * 1024, 'ru')).toBe('15,3 МБ');
    expect(Dl.sizeText(15.25 * 1024 * 1024, 'en')).toBe('15.3 MB');
    for (const s of [T.dateText('ar', iso), T.dateText('ar', iso, true), whenText('ar', iso), moneyOf(120050, 'ILS', 'ar'), Dl.sizeText(15 * 1024 * 1024, 'ar')]) {
      expect(ARABIC_INDIC_DIGIT.test(s), s).toBe(false);
    }
  });

  test('a built bundle: each pack is a part of its own (at most 16 KiB gzip), named by no page, loaded by nothing but its import; the entry carries none of their words', () => {
    const dir = [process.env.SW_RESIDENT_BUNDLE, path.join(REPO, 'smplwise_vms', 'www-resident'), path.join(FRONTEND, 'dist-resident')]
      .find((d) => d && existsSync(path.join(d, 'index.html')));
    test.skip(!dir, 'not built here (npm run build:resident)');
    const html = readFileSync(path.join(dir!, 'index.html'), 'utf8');
    const named = new Set([...html.matchAll(/(?:src|href)="\.\/assets\/([^"]+)"/g)].map((m) => m[1]));
    const assets = readdirSync(path.join(dir!, 'assets'));
    const entry = assets.filter((f) => named.has(f) && /\.(js|css)$/.test(f)).map((f) => readFileSync(path.join(dir!, 'assets', f), 'utf8')).join('\n');
    for (const lang of ['ar', 'ru'] as const) {
      const parts = assets.filter((f) => new RegExp(`^lang-${lang}-[A-Za-z0-9_-]{8,}\\.js$`).test(f));
      expect(parts, `the ${lang} pack`).toHaveLength(1);
      expect(named.has(parts[0]), `${parts[0]} is not named by index.html`).toBe(false);
      const body = readFileSync(path.join(dir!, 'assets', parts[0]));
      expect(gzipSync(body).length, `${parts[0]} gzip`).toBeLessThanOrEqual(16 * 1024);
      expect(body.toString('utf8'), parts[0]).not.toMatch(/\bimport\b/); // words only: the part needs nothing of the page
      expect(entry, `the entry reaches ${parts[0]} by its file name`).toContain(parts[0]);
    }
    // the entry's own Arabic and Cyrillic: only the two languages' names in the picker and their "preliminary translation" marks (owner
    // decision 2026-12-20; an escaped letter counts too). The page's note is in the packs only: none of its words, in any language
    const plain = entry.replace(/\\u([0-9a-fA-F]{4})/g, (_m, x: string) => String.fromCharCode(parseInt(x, 16)));
    const own = (re: RegExp) => [...new Set([...plain.matchAll(re)].map((m) => m[0]))].sort();
    expect(own(/[؀-ۿ]+/g)).toEqual(['العربية', ...MARKS.ar.split(' ')].sort());
    expect(own(/[Ѐ-ӿ]+/g)).toEqual(['Русский', ...MARKS.ru.split(' ')].sort());
    expect(plain).not.toMatch(/preliminary translation|tell the building management/i);
  });
});
