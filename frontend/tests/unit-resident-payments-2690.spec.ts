import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/resident/sections';
import { cleanAnswer, moneyOf, PAY_WORDS } from '../src/resident/section-payments';
import { sections, tabsFor } from '../src/resident/registry';
import type { Me } from '../src/resident/api';

// TENANTS-PAY-2690: the payments section of the residents' page (src/resident/section-payments.ts), Node only.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-payments-2690.spec.ts
// Invented sample data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../src/resident/section-payments.ts');
const me = (features: string[]): Me => ({
  device: { id: 'd1', kind: 'browser', label: 'x', paired_at: '2026-12-15T09:00:00Z' },
  cards: [{ id: 'c1', name: 'דנה', role: 'tenant', building: 'מגדל', unit: '23', lang: 'he' }], consent: { asked: true, answer: null }, new_devices: 0, features,
});

test.describe('TENANTS-PAY-2690 residents\' payments section', () => {
  test('it registers one tab that needs the gate\'s payments router, between home and settings', () => {
    const s = sections().find((x) => x.id === 'payments');
    expect(s?.feature).toBe('payments');
    expect(s?.order).toBe(30);
    expect(tabsFor(me(['payments']), sections()).map((x) => x.id)).toEqual(['home', 'payments', 'settings']);
    expect(tabsFor(me([]), sections()).map((x) => x.id)).toEqual(['home', 'settings']);
  });

  test('an answer keeps only what the section draws; a reporter or a treasurer field is dropped', () => {
    const out = cleanAnswer({
      can_report: true,
      charges: [
        { id: 'r1', title: 'ועד', amount_minor: 25000, currency: 'ILS', due_date: '2027-03-10', period: '2027-03', state: 'reported', notice: null, unit: '23', building: 'מגדל',
          payee: '', pay_link: '', can_report: false, reporters: [{ name: 'רון' }], reference: '88231', means: 'cash' },
        { id: 'r2', title: 'x', amount_minor: 1.5, state: 'unpaid' },
        { id: 'r3', title: 'x', amount_minor: 100, state: 'weird' },
      ],
    });
    expect(out?.charges.map((c) => c.id)).toEqual(['r1']);
    expect(Object.keys(out!.charges[0]).sort()).toEqual(['amount_minor', 'building', 'can_report', 'currency', 'due_date', 'id', 'notice', 'pay_link', 'payee', 'period', 'state', 'title', 'unit', 'unit_name']);
    expect(cleanAnswer(null)).toBeNull();
    expect(cleanAnswer({ charges: 'x' })).toBeNull();
  });

  test('money in the page language from minor units', () => {
    expect(moneyOf(25000, 'ILS', 'en')).toContain('250');
    expect(moneyOf(25050, 'ILS', 'en')).toContain('250.50');
    expect(moneyOf(25000, 'ILS', 'he')).toContain('₪');
  });

  test('every word has Hebrew and English with the same placeholders', () => {
    for (const [k, w] of Object.entries(PAY_WORDS)) {
      expect(w.he, k).not.toBe('');
      expect(w.en, k).not.toBe('');
      expect((w.he.match(/\{\w+\}/g) ?? []).sort(), k).toEqual((w.en.match(/\{\w+\}/g) ?? []).sort());
    }
  });

  test('the section builds no link and has no card, bank or standing-order field', () => {
    const src = readFileSync(SRC, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(/createElement\(['"]a['"]\)|h\(['"]a['"]|\.href\s*=|window\.open|location\.(assign|href)/);
    expect(src).not.toMatch(/card_number|iban|cvv|standing_order|bank_account|account_number/i);
    expect(src).not.toMatch(/['"`]he-IL['"`]/);
  });
});
