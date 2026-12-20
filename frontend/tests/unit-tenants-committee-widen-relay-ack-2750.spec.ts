import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en as COMMITTEE_EN } from '../src/i18n/lang/en/i18n/msg/tenants-committee';
import { offersMore } from '../src/tenants/committee-items-logic';

// TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750 (docs/changes/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750.md): the chain review's
// C4 - widening the bound of an item whose schedule drives a relay needs the relay confirmation, like the exposure. The server judges it on
// a fresh read and refuses a wider bound without it (422 tenants_committee_relay_ack); the board's bound dialog then shows the exposure's
// own check box and sends `relay_ack: true` - only while the bound it saves is wider (`offersMore`, the server's offers_more). Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-committee-widen-relay-ack-2750.spec.ts
// Invented data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const pyExecutor = fs.readFileSync(path.join(REPO, 'smplwise_vms/backend/smplwise/services/committee_schedules.py'), 'utf8');
const panelSrc = fs.readFileSync(path.join(HERE, '../src/tenants/committee-items-panel.ts'), 'utf8');

const OLD = { min: 420, max: 540, step: 15 };

test.describe('committee schedules: widening a relay item\'s bound asks for the relay confirmation', () => {
  test('a wider bound offers a value the old one did not: a lower start, a higher end, a shifted or a finer grid', () => {
    expect(offersMore(OLD, 405, 540, 15), 'a lower start').toBe(true);
    expect(offersMore(OLD, 420, 555, 15), 'a higher end').toBe(true);
    expect(offersMore(OLD, 420, 540, 5), 'a finer step').toBe(true);
    expect(offersMore(OLD, 430, 520, 30), 'a grid off the old one (430 was never offered)').toBe(true);
    expect(offersMore(OLD, 405, 525, 15), 'a lower start with a lower end').toBe(true);
  });

  test('a narrower bound, a coarser step on the same grid and the same bound offer nothing new', () => {
    expect(offersMore(OLD, 420, 540, 15)).toBe(false);
    expect(offersMore(OLD, 450, 540, 15)).toBe(false);
    expect(offersMore(OLD, 420, 510, 15)).toBe(false);
    expect(offersMore(OLD, 420, 540, 30)).toBe(false);
    expect(offersMore(OLD, 450, 510, 60)).toBe(false);
  });

  test('the board asks with the same rule as the server (services/committee_schedules.offers_more)', () => {
    expect(pyExecutor).toMatch(/def offers_more\(/);
    expect(pyExecutor).toContain('return lo < old_lo or hi > old_hi or (lo - old_lo) % old_step != 0 or step % old_step != 0');
  });

  test('the bound dialog shows the exposure\'s own check box, worded in both languages, and the hint has its English', () => {
    const label = 'בדקתי מה מחובר לממסר, ואין בו מנעול, צופר או שער';
    const en = COMMITTEE_EN as Record<string, string>;
    expect(en[label]).toBe('I checked what the relay drives: no lock, siren or gate');
    expect(panelSrc).toContain('data-bound-relay-confirm');
    expect(panelSrc.split(`tr('${label}')`).length - 1, 'one label, used by the exposure and by the bound dialog').toBe(1);
    const hint = /data-bound-relay-hint>\$\{tr\('([^']+)'\)\}/.exec(panelSrc);
    expect(hint, 'the hint line of the bound dialog').toBeTruthy();
    expect(en[hint![1]]).toBeTruthy();
    expect(/[֐-׿]/.test(en[hint![1]])).toBe(false);
  });
});
