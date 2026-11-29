import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// FIX-MH5-2573 (fifth deep review of maps and the home interface, the MH4-01 remainder; on top of FIX-MH3-2571): the site-off dialog's
// follow-up (the status polling) that fails after the dialog was closed is no longer silent - the runs went on at the server, so it is a
// note, not a failure: kept for the page and shown (amber, "not known") the next time the dialog opens, and read out to a screen reader.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-mh5-2573-siteoff.spec.ts

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const src = fs.readFileSync(path.join(SRC, 'screens/home-site-off.ts'), 'utf8');

test('a follow-up that failed after the close is kept, never written into a later dialog run', () => {
  const confirm = src.slice(src.indexOf('private async confirm()'), src.indexOf('private namesOf('));
  expect(confirm).toMatch(/\} else if \(!follow\.stopped\) \{[\s\S]*?missedFollow = tr\('המעקב אחרי "\{action\}" הקודם נקטע אחרי שהחלון נסגר/);
  expect(confirm).toContain('announce(missedFollow);');
  expect(confirm).toContain('const action = BULK_KIND_LABEL[this.kind];');
});

test('the next opening shows it once, amber (unknown), in the list step and in the single-building confirm step', () => {
  expect(src).toMatch(/export function takeMissedFollow\(\): string \| null \{\s*const m = missedFollow;\s*missedFollow = null;\s*return m;/);
  const show = src.slice(src.indexOf('  show(o:'), src.indexOf('  private close ='));
  expect(show).toContain("this.missed = takeMissedFollow() ?? '';");
  expect(src).toContain('<div class="note" role="status" data-site-off-missed data-unknown="true">${this.missed}</div>');
  expect(src).toMatch(/return html`\$\{missed\}<p class="lead">/);
  expect(src).toMatch(/return html`\$\{missed\}<div class="big" data-site-off-question/);
});
