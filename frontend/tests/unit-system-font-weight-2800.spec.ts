import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

// NAV-SHIFT-FONT-2800: the residents' app and the public pages carry no web font (their CSP allows none): the letters are the device's own.
// Windows draws them in Segoe UI, whose Hebrew ends at bold (700); a heavier weight picks "Segoe UI Black", which has no Hebrew letter, and
// the title falls to a serif. So nothing on these pages is heavier than bold - in a sheet, in a style written by a module, and in the
// browser's own rule for <b> / <strong> ("bolder": 900 inside a text of 600 or more).
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const PAGES = ['resident', 'public-ticket'] as const;
const BOLD = 700;

const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = path.join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : /\.(css|ts)$/.test(n) ? [p] : [];
});
const bare = (file: string): string => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));

/** Every weight a source text asks for that the device's Hebrew letters do not have: `line: declaration`. */
function heavy(text: string): string[] {
  const out: string[] = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/(?:font-weight\s*:|fontWeight\s*[:=]|--[a-z-]*(?:fw|weight)[a-z-]*\s*:|(?<![-\w])font\s*:)\s*['"]?([a-z]+|\d+)\b/g)) {
      if (m[1] === 'bolder' || Number(m[1]) > BOLD) out.push(`${i + 1}: ${m[0]}`);
    }
  });
  return out;
}

for (const page of PAGES) {
  test(`${page}: no text asks for a weight above bold`, () => {
    const files = walk(path.join(SRC, page));
    expect(files.length).toBeGreaterThan(5);
    expect(files.flatMap((f) => heavy(bare(f)).map((x) => `${path.relative(SRC, f).replaceAll('\\', '/')}:${x}`))).toEqual([]);
  });

  test(`${page}: <b> and <strong> are bold, not "bolder" than the text around them`, () => {
    const css = bare(path.join(SRC, page, 'styles.css'));
    expect(/(?:^|\})\s*b,\s*strong\s*\{\s*font-weight:\s*700;?\s*\}/m.test(css), 'the sheet says b, strong { font-weight: 700 }').toBe(true);
  });
}

test('the reader of the sources sees every way a weight is written', () => {
  for (const s of ['font-weight: 800;', 'font-weight:900}', "el.style.fontWeight = '800'", 'font: 800 1rem/1.2 var(--sw-font)', '--sw-fw-title: 850;', 'font-weight: bolder']) expect(heavy(s), s).toHaveLength(1);
  for (const s of ['font-weight: 700;', 'font-weight: 650', 'font: inherit', 'font: 700 1rem Arial', 'font-size: 800px', 'font-weight: var(--x)']) expect(heavy(s), s).toEqual([]);
});
