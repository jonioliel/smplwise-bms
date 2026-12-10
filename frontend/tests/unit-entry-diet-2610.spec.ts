import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isTicketId } from '../src/tickets/ticket-id';
import { isTicketId as modelIsTicketId } from '../src/tickets/model';

// ENTRY-DIET-2610 (docs/changes/ENTRY-DIET-2610.md): the settings chrome (the settings navigation column with its index, and the
// bridge-key notice line) and the ticket dictionaries the shell pulled in through tickets/model left the entry chunk. Source checks of
// the wiring here (the shell loads Lit decorators); scripts/lazy-tags-check.mjs keeps the modules out of the entry (NOT_IN_ENTRY), and the
// browser side - the column arrives, and a failed chunk shows "רענן את הדף" - is evidence-entry-diet-2610.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-entry-diet-2610.spec.ts

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (f: string) => readFileSync(path.join(ROOT, 'frontend/src', f), 'utf8');
/** The eager (non-type) import specifiers of a module. */
const eagerImports = (text: string): string[] =>
  [...text.matchAll(/^\s*import\s+(?!type\s)(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/gm)].map((m) => m[1]);

test('the shell imports none of the moved modules eagerly', () => {
  const app = eagerImports(src('shell/sw-app.ts'));
  for (const gone of ['../screens/system-nav', '../components/sw-bridge-key-banner', '../tickets/model', '../screens/system-index']) expect(app, gone).not.toContain(gone);
  expect(app).toContain('./settings-chrome-lazy');
  expect(app).toContain('../tickets/ticket-id');
  // the chunk itself carries the column (REVIEW-2610-LOWS: the bridge-key notice line has a loader of its own)
  const chrome = eagerImports(src('shell/settings-chrome.ts'));
  expect(chrome).toEqual(['../screens/system-nav']);
});

test('the settings chrome loads through the settling chunk loader, with a visible failed state', () => {
  const lazy = src('shell/settings-chrome-lazy.ts');
  expect(lazy).toMatch(/chunkLoader\(\(\) => import\('\.\/settings-chrome'\), 'settings navigation', \(\) => customElements\.get\('system-nav'\) !== undefined\)/);
  expect(lazy).toContain('data-settings-nav-failed');
  // REVIEW-2610-LOWS: "נסו שוב" first (no reload), "רענן את הדף" after a failed retry
  expect(lazy).toContain("actionLabel=${again ? tr('נסו שוב') : tr('רענן את הדף')} @action=${again ? press : reloadPage}");
  expect(lazy).toContain("settingsNavFailedPanel(settled: () => void): TemplateResult {\n  return failedPanel(NAV, loadSettingsChrome, settled, false, tr('ניווט ההגדרות לא נטען'),");
  // the English pack has the new words (the other two come from REVIEW-2600C-FIXES)
  const en = src('i18n/lang/en/i18n/msg/components.ts');
  for (const k of ['ניווט ההגדרות לא נטען', 'רעננו את הדף ונסו שוב', 'רענן את הדף']) expect(en, k).toContain(`'${k}':`);
});

test('sw-app draws <system-nav> and <sw-bridge-key-banner> only once the chunk landed, and is not ready while it is in flight', () => {
  const app = src('shell/sw-app.ts');
  expect(app.match(/<system-nav[\s>]/g)?.length, 'one <system-nav> tag').toBe(1);
  const nav = app.slice(app.indexOf('  private renderSettingsNav()'), app.indexOf('\n  }\n', app.indexOf('  private renderSettingsNav()')));
  expect(nav).toContain('if (this.settingsChrome()) return html`<system-nav');
  // REVIEW-2610-LOWS: an empty box of the column's size on the first load, the failed state otherwise
  expect(nav).toContain('return settingsNavFailed() ? settingsNavFailedPanel(() => this.requestUpdate()) : settingsNavSlot(this.phone);');
  const notice = app.slice(app.indexOf('  private renderBridgeKeyNotice('), app.indexOf('\n  }\n', app.indexOf('  private renderBridgeKeyNotice(')));
  expect(notice).toContain("if (area !== 'system'");
  expect(notice).toContain("this.bridgeKeyBanner() ? html`<sw-bridge-key-banner></sw-bridge-key-banner>` : nothing");
  const chrome = app.slice(app.indexOf('  private settingsChrome()'), app.indexOf('\n  }\n', app.indexOf('  private settingsChrome()')));
  // asked once (idle -> loading); a failed load is not asked for again on every render
  expect(chrome).toContain("if (st === 'idle') void loadSettingsChrome().then(() => this.requestUpdate());");
  expect(app).toMatch(/toggleAttribute\('data-shell-ready',[^\n]*loadSettingsChrome\.state\(\) !== 'loading'\)/);
  // the failed panel keeps the column's place (never stretched like the page)
  expect(app).toMatch(/main > \.screen\[data-settings\] > \.settings-nav-failed \{\s*flex: none;/);
  expect(app).toContain('main > .screen[data-settings] > :not(system-nav):not(.settings-nav-failed):not(.settings-nav-slot) {');
});

test('isTicketId moved to tickets/ticket-id unchanged; tickets/model re-exports the same function', () => {
  expect(modelIsTicketId).toBe(isTicketId);
  expect(isTicketId('0123456789abcdef')).toBe(true);
  for (const s of [undefined, '', 'mine', '0123456789ABCDEF', '0123456789abcde', '0123456789abcdef0', 'g123456789abcdef']) expect(isTicketId(s), String(s)).toBe(false);
});

test('lazy-tags-check keeps the moved modules out of the entry chunk', () => {
  const check = readFileSync(path.join(ROOT, 'frontend/scripts/lazy-tags-check.mjs'), 'utf8');
  for (const m of ['shell/settings-chrome.ts', 'screens/system-nav.ts', 'screens/system-index.ts', 'components/sw-bridge-key-banner.ts', 'tickets/model.ts', 'tickets/text.ts']) expect(check, m).toContain(`'${m}'`);
});
