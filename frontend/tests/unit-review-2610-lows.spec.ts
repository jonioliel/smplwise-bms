import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETTINGS_GROUPS, searchSettings } from '../src/screens/system-index';
import { chunkLoader } from '../src/components/chunk-loader';
import { leavesNoGlobals } from './helpers/page-globals';

// REVIEW-2610-LOWS (docs/changes/REVIEW-2610-LOWS.md): the low findings of the 2.61 general review.
// - L4: the rows that left "מערכת ותשתית" (SETTINGS-NAV-ROOM-2610) are still found by the old group's words.
// - L1 / L2 wiring (source checks - the shell loads Lit decorators): the in-flight placeholder, the retry without a reload, the
//   bridge-key notice's own loader. The browser side is evidence-review-2610-lows.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-review-2610-lows.spec.ts

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (f: string) => readFileSync(path.join(ROOT, 'frontend/src', f), 'utf8');
const found = (q: string) => searchSettings(SETTINGS_GROUPS, q).map((r) => r.entry.href);

test('L4: the old group name finds the rows that moved to "תחזוקה ואבחון" and "ערוץ ההודעות", as it finds the rows still in it', () => {
  expect(found('מערכת עדכונים')).toContain('#/system/update');
  expect(found('תשתית גיבוי')).toContain('#/system/diagnostics?tab=backup');
  expect(found('מערכת ותשתית יומן חי')).toContain('#/system/logs');
  expect(found('מערכת ערוץ ההודעות')).toContain('#/system/messaging-accounts');
  expect(found('תשתית whatsapp')).toContain('#/system/messaging-accounts');
  // every row of the new group answers the old group's name
  const maint = SETTINGS_GROUPS.find((g) => g.id === 'maintenance')!;
  for (const e of maint.entries) expect(found(`מערכת ותשתית ${e.label}`), e.label).toContain(e.href);
  // branch review 2620 L4: the alias is the old group's label through the same catalogue (tr), so the moved rows answer the old name
  // exactly like the rows still in that group, in either interface language - "תשתית" finds both groups' rows, and no extra English
  // words widen an English search beyond the old group
  const sys = SETTINGS_GROUPS.find((g) => g.id === 'system')!;
  expect(maint.alias).toBe(sys.label);
  const msg = SETTINGS_GROUPS.flatMap((g) => g.entries).find((e) => e.tab === 'messaging-accounts')!;
  expect(msg.alias).toBe(sys.label);
  const infra = found('תשתית');
  for (const e of [...sys.entries, ...maint.entries, msg]) expect(infra, e.label).toContain(e.href);
  const index = src('screens/system-index.ts');
  expect(index).toContain("alias: tr('מערכת ותשתית'),");
  expect(index).not.toMatch(/system infrastructure|system and infrastructure'/);
  // search-only: only these carry an alias
  expect(SETTINGS_GROUPS.filter((g) => g.alias).map((g) => g.id)).toEqual(['maintenance']);
  expect(SETTINGS_GROUPS.flatMap((g) => g.entries).filter((e) => e.alias).map((e) => e.tab)).toEqual(['messaging-accounts']);
  expect(found('מערכת zzzz')).toEqual([]);
});

test('L1: on the first load the column place holds an empty box of the column size, from the tokens the column reads', () => {
  const app = src('shell/sw-app.ts');
  const nav = app.slice(app.indexOf('  private renderSettingsNav()'), app.indexOf('\n  }\n', app.indexOf('  private renderSettingsNav()')));
  expect(nav).toContain('return settingsNavFailed() ? settingsNavFailedPanel(() => this.requestUpdate()) : settingsNavSlot(this.phone);');
  expect(app).toMatch(/main > \.screen\[data-settings\] > \.settings-nav-slot \{\s*flex: none;\s*inline-size: var\(--sw-settings-nav-w\);/);
  expect(app).toMatch(/\.settings-nav-slot \{\s*inline-size: auto;\s*block-size: calc\(var\(--sw-settings-nav-row-pad\) \+ var\(--sw-settings-nav-field-h\)\);/);
  expect(app).toMatch(/\.settings-nav-slot\[data-compact\] \{\s*block-size: calc\(var\(--sw-settings-nav-row-pad-compact\) \+ var\(--sw-settings-nav-field-h\)\);/);
  // the failed state keeps the same width token
  expect(app).toMatch(/main > \.screen\[data-settings\] > \.settings-nav-failed \{\s*flex: none;\s*inline-size: var\(--sw-settings-nav-w\);/);
  const tokens = src('design/tokens.ts');
  expect(tokens).toContain("'--sw-settings-nav-w': same('236px'),");
  expect(tokens).toContain("'--sw-settings-nav-row-pad': same('12px'),");
  expect(tokens).toContain("'--sw-settings-nav-row-pad-compact': same('10px'),");
  expect(tokens).toContain("'--sw-settings-nav-field-h': same('44px'),");
  expect(app).toContain('main > .screen[data-settings] > :not(system-nav):not(.settings-nav-failed):not(.settings-nav-slot) {');
  const lazy = src('shell/settings-chrome-lazy.ts');
  expect(lazy).toContain('<div class="settings-nav-slot" ?data-compact=${compact} aria-hidden="true" data-settings-nav-slot></div>');
  // branch review 2620 L3: the column reads the same tokens (one source of truth), no literal 236 / 12 + 44 / 10 + 44 left
  const sn = src('screens/system-nav.ts');
  expect(sn).toMatch(/:host \{[^}]*inline-size: var\(--sw-settings-nav-w\);/);
  expect(sn).toMatch(/@media \(max-width: 1100px\) \{\s*:host \{[^}]*padding: var\(--sw-settings-nav-row-pad\) var\(--sw-page-pad\) 0;/);
  expect(sn.match(/padding: var\(--sw-settings-nav-row-pad-compact\) 12px 0;/g)?.length).toBe(2);
  expect(sn).toMatch(/\.search input \{\s*min-block-size: var\(--sw-settings-nav-field-h\);/);
  expect(sn).not.toMatch(/inline-size: 236px|padding: 1[02]px (12px|var\(--sw-page-pad\)) 0|min-block-size: 44px/);
});

test('L2: the failed states retry without a reload, stop retrying by themselves after a failed retry, and the notice has its own', () => {
  const lazy = src('shell/settings-chrome-lazy.ts');
  expect(lazy).toMatch(/chunkLoader\(\(\) => import\('\.\/settings-chrome'\), 'settings navigation', \(\) => customElements\.get\('system-nav'\) !== undefined\)/);
  expect(lazy).toMatch(/chunkLoader\(\(\) => import\('\.\.\/components\/sw-bridge-key-banner'\), 'bridge-key notice', \(\) => customElements\.get\('sw-bridge-key-banner'\) !== undefined\)/);
  expect(lazy).toContain("actionLabel=${again ? tr('נסו שוב') : tr('רענן את הדף')} @action=${again ? press : reloadPage}");
  // branch review 2620 L1: only the user's press switches the button; M2: any failed retry stops the automatic ones
  expect(lazy).toContain('const again = !r.pressFailed;');
  expect(lazy).toContain('if (pressed) r.pressFailed = true;');
  expect(lazy).toMatch(/r\.anyFailed = true;/);
  expect(lazy).toContain(".filter(([load, r]) => load.state() === 'failed' && !r.anyFailed)");
  // L2: a retry in flight keeps the failed state drawn (no swap to the first-load box)
  expect(lazy).toContain("return loadSettingsChrome.state() === 'failed' || NAV.retrying;");
  expect(lazy).toContain("return loadBridgeKeyBanner.state() === 'failed' || NOTICE.retrying;");
  expect(src('shell/settings-chrome.ts')).not.toMatch(/^import '\.\.\/components\/sw-bridge-key-banner'/m);
  const app = src('shell/sw-app.ts');
  // the route-change retry (online, until one failed)
  expect(app).toContain("if (areaOf(route) === 'system' && navigator.onLine) {\n        const again = retryOnRoute();");
  const chrome = app.slice(app.indexOf('  private settingsChrome()'), app.indexOf('\n  }\n', app.indexOf('  private settingsChrome()')));
  expect(chrome).toContain("if (st === 'idle') void loadSettingsChrome()");
  expect(chrome).not.toContain('retry');
  // M1 / L6: the notice line, its chunk and its failed line only for a system administrator on a local API session
  const notice = app.slice(app.indexOf('  private renderBridgeKeyNotice('), app.indexOf('\n  }\n', app.indexOf('  private renderBridgeKeyNotice(')));
  expect(notice).toContain("if (!isApi() || onRemote() || !can('system.configure')) return nothing;");
  expect(notice.indexOf("can('system.configure')")).toBeLessThan(notice.indexOf('bridgeKeyNoticeFailed()'));
  expect(notice.indexOf("can('system.configure')")).toBeLessThan(notice.indexOf('this.bridgeKeyBanner()'));
  expect(notice).toContain('if (bridgeKeyNoticeFailed()) return bridgeKeyNoticeFailedLine(() => this.requestUpdate());');
  expect(app.match(/this\.bridgeKeyBanner\(\)/g)?.length, 'the notice chunk is asked from one place').toBe(1);
  // the column's failed panel no longer speaks for the notice
  expect(app).not.toContain('noticeHidden');
  expect(lazy).not.toContain('עד שהניווט ייטען');
  // the shell is not ready while either chunk is in flight (the notice loader is only asked for the users above)
  expect(app).toMatch(/toggleAttribute\('data-shell-ready',[^\n]*loadBridgeKeyBanner\.state\(\) !== 'loading' && loadSettingsChrome\.state\(\) !== 'loading'\)/);
  // M2: the service worker keeps one cache entry per hashed file - a `?retry=` answer is stored under the clean address
  const sw = src('pwa/sw.ts');
  expect(sw).toContain("cacheFirst(shellStore(), req, fetch, later, url.searchParams.has('retry') ? url.origin + url.pathname : req)"); // FLAKY-LOAD-2790: unit-sw-shell-cache-2790 runs the key itself
  // every new word has its English
  const en = src('i18n/lang/en/i18n/msg/components.ts');
  for (const k of ['ייתכן שהחיבור נקטע לרגע', 'בדיקת הודעות האבטחה לא נטענה', 'ייתכן שיש הודעת אבטחה פתוחה על מפתח הגשר', 'נסו שוב', 'רענן את הדף', 'רעננו את הדף ונסו שוב']) expect(en, k).toContain(`'${k}':`);
  expect(en).not.toContain('עד שהניווט ייטען');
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

leavesNoGlobals();
