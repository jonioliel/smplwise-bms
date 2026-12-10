import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETTINGS_GROUPS, searchSettings } from '../src/screens/system-index';
import { chunkLoader } from '../src/components/chunk-loader';

// REVIEW-2610-LOWS (docs/changes/REVIEW-2610-LOWS.md): the low findings of the 2.61 general review.
// - L4: the rows that left "מערכת ותשתית" (SETTINGS-NAV-ROOM-2610) are still found by the old group's words.
// - L1 / L2 wiring (source checks - the shell loads Lit decorators): the in-flight placeholder, the retry without a reload, the
//   bridge-key notice's own loader. The browser side is evidence-review-2610-lows.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-review-2610-lows.spec.ts

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (f: string) => readFileSync(path.join(ROOT, 'frontend/src', f), 'utf8');
const found = (q: string) => searchSettings(SETTINGS_GROUPS, q).map((r) => r.entry.href);

test('L4: the old group words find the rows that moved to "תחזוקה ואבחון" and "ערוץ ההודעות"', () => {
  expect(found('מערכת עדכונים')).toContain('#/system/update');
  expect(found('תשתית גיבוי')).toContain('#/system/diagnostics?tab=backup');
  expect(found('מערכת ותשתית יומן חי')).toContain('#/system/logs');
  expect(found('system updates')).toContain('#/system/update');
  expect(found('infrastructure backup')).toContain('#/system/diagnostics?tab=backup');
  expect(found('מערכת ערוץ ההודעות')).toContain('#/system/messaging-accounts');
  expect(found('תשתית whatsapp')).toContain('#/system/messaging-accounts');
  expect(found('infrastructure whatsapp')).toContain('#/system/messaging-accounts');
  // every row of the new group answers the old group's name
  const maint = SETTINGS_GROUPS.find((g) => g.id === 'maintenance')!;
  for (const e of maint.entries) expect(found(`מערכת ותשתית ${e.label}`), e.label).toContain(e.href);
  // the alias is search-only: the group's drawn label is unchanged, and only the moved group carries one
  expect(maint.alias).toContain('מערכת ותשתית');
  expect(SETTINGS_GROUPS.filter((g) => g.alias).map((g) => g.id)).toEqual(['maintenance']);
  // a word of neither still finds nothing in the moved rows
  expect(found('מערכת zzzz')).toEqual([]);
});

test('L1: while the column chunk is in flight its place holds an empty box of the column size', () => {
  const app = src('shell/sw-app.ts');
  const nav = app.slice(app.indexOf('  private renderSettingsNav()'), app.indexOf('\n  }\n', app.indexOf('  private renderSettingsNav()')));
  expect(nav).toContain("if (loadSettingsChrome.state() !== 'failed') return settingsNavSlot(this.phone);");
  expect(app).toMatch(/main > \.screen\[data-settings\] > \.settings-nav-slot \{\s*flex: none;\s*inline-size: var\(--sw-settings-nav-w\);/);
  expect(app).toMatch(/\.settings-nav-slot \{\s*inline-size: auto;\s*block-size: var\(--sw-settings-nav-row-h\);/);
  expect(app).toMatch(/\.settings-nav-slot\[data-compact\] \{\s*block-size: var\(--sw-settings-nav-row-h-compact\);/);
  // the design tokens carry the column's sizes
  const tokens = src('design/tokens.ts');
  expect(tokens).toContain("'--sw-settings-nav-w': same('236px'),");
  expect(tokens).toContain("'--sw-settings-nav-row-h': same('56px'),");
  expect(tokens).toContain("'--sw-settings-nav-row-h-compact': same('54px'),");
  expect(app).toContain('main > .screen[data-settings] > :not(system-nav):not(.settings-nav-failed):not(.settings-nav-slot) {');
  const lazy = src('shell/settings-chrome-lazy.ts');
  expect(lazy).toContain('<div class="settings-nav-slot" ?data-compact=${compact} aria-hidden="true" data-settings-nav-slot></div>');
  // the column's own sizes the box copies (system-nav.ts): 236 px wide; up to 1100 px a 44 px field under 12 px (10 px compact)
  const sn = src('screens/system-nav.ts');
  expect(sn).toMatch(/:host \{[^}]*inline-size: 236px;/);
  expect(sn).toMatch(/@media \(max-width: 1100px\) \{\s*:host \{[^}]*padding: 12px var\(--sw-page-pad\) 0;/);
  expect(sn).toMatch(/:host\(\[compact\]\) \{\s*padding: 10px 12px 0;/);
  expect(sn).toMatch(/\.search input \{\s*min-block-size: 44px;/);
});

test('L2: the failed state retries the chunk without a reload; the bridge-key notice has its own loader', () => {
  const lazy = src('shell/settings-chrome-lazy.ts');
  expect(lazy).toMatch(/chunkLoader\(\(\) => import\('\.\/settings-chrome'\), 'settings navigation', \(\) => customElements\.get\('system-nav'\) !== undefined\)/);
  expect(lazy).toMatch(/chunkLoader\(\(\) => import\('\.\.\/components\/sw-bridge-key-banner'\), 'bridge-key notice', \(\) => customElements\.get\('sw-bridge-key-banner'\) !== undefined\)/);
  expect(lazy).toContain("actionLabel=${again ? tr('נסו שוב') : tr('רענן את הדף')} @action=${again ? retry : reloadPage}");
  expect(lazy).toContain('if (!ok) retryFailed = true;');
  // the column's chunk no longer carries the notice line
  expect(src('shell/settings-chrome.ts')).not.toMatch(/^import '\.\.\/components\/sw-bridge-key-banner'/m);
  const app = src('shell/sw-app.ts');
  const banner = app.split('\n').find((l) => l.includes('<sw-bridge-key-banner>')) ?? '';
  expect(banner).toContain('!this.bridgeKeyBanner()');
  expect(banner).not.toContain('settingsChrome()');
  // asked again once per route change into הגדרות while online, never on every render
  expect(app).toContain("if (areaOf(route) === 'system' && navigator.onLine && (loadSettingsChrome.state() === 'failed' || loadBridgeKeyBanner.state() === 'failed')) {");
  const chrome = app.slice(app.indexOf('  private settingsChrome()'), app.indexOf('\n  }\n', app.indexOf('  private settingsChrome()')));
  expect(chrome).toContain("if (st === 'idle') void loadSettingsChrome()");
  expect(chrome).not.toContain('retrySettingsChrome');
  // the shell is not ready while either chunk is in flight
  expect(app).toMatch(/toggleAttribute\('data-shell-ready',[^\n]*loadBridgeKeyBanner\.state\(\) !== 'loading' && loadSettingsChrome\.state\(\) !== 'loading'\)/);
  // the notice is said to be hidden only to a user it is for (the line's own rule)
  expect(app).toContain("const noticeHidden = loadBridgeKeyBanner.state() === 'failed' && isApi() && !onRemote() && can('system.configure');");
  // every new word has its English
  const en = src('i18n/lang/en/i18n/msg/components.ts');
  for (const k of ['ייתכן שהחיבור נקטע לרגע', 'הודעות האבטחה של ההגדרות לא מוצגות עד שהניווט ייטען.', 'נסו שוב', 'רענן את הדף', 'רעננו את הדף ונסו שוב']) expect(en, k).toContain(`'${k}':`);
});

test('L2: a loader with a landed check retries the address the browser named, past its module map; without one it calls load() again', async () => {
  const warn = console.warn;
  console.warn = () => {};
  const g = globalThis as { location?: { href: string } };
  const had = 'location' in g;
  const keep = g.location;
  g.location = { href: 'http://arx.example.test/arx/#/system/diagnostics' };
  try {
    const failure = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module: http://arx.example.test/arx/assets/settings-chrome-AbCd1234.js'));
    // with `landed`: the second ask does not call load() again (the browser would answer it from its module map without a request) -
    // it imports the named address with a fresh query (in node that import fails, so the state stays failed)
    let calls = 0;
    const withCheck = chunkLoader(() => ((calls += 1), failure()), 'test', () => false);
    await expect(withCheck()).resolves.toBe(false);
    await expect(withCheck()).resolves.toBe(false);
    expect(calls, 'load() only for the first ask').toBe(1);
    expect(withCheck.state()).toBe('failed');
    // without `landed` (the other loaders): load() each time, as before
    let plain = 0;
    const without = chunkLoader(() => ((plain += 1), failure()), 'test');
    await without();
    await without();
    expect(plain).toBe(2);
    // an address of another origin, or no address at all, is never imported: load() again
    let other = 0;
    const foreign = chunkLoader(() => ((other += 1), Promise.reject(new TypeError('Failed to fetch dynamically imported module: https://evil.example.test/x.js'))), 'test', () => true);
    await foreign();
    await foreign();
    expect(other).toBe(2);
    let none = 0;
    const safari = chunkLoader(() => ((none += 1), Promise.reject(new TypeError('Importing a module script failed.'))), 'test', () => true);
    await safari();
    await safari();
    expect(none).toBe(2);
  } finally {
    console.warn = warn;
    if (had) g.location = keep;
    else delete g.location;
  }
});

test('L2: lazy-tags-check keeps the notice line out of the entry chunk', () => {
  const check = readFileSync(path.join(ROOT, 'frontend/scripts/lazy-tags-check.mjs'), 'utf8');
  expect(check).toContain("'components/sw-bridge-key-banner.ts'");
});
