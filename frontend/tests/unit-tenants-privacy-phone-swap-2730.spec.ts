import { test, expect } from '@playwright/test';
import { formOf, numberWatchState, opensNumberWatch } from '../src/tenants/residents-logic';
import type { TenantNumberWatch } from '../src/api/generated/wire-tenants';

// TENANTS-PRIVACY-PHONE-SWAP-2730 (docs/changes/TENANTS-PRIVACY-PHONE-SWAP-2730.md): the week after the management writes a new number
// on a card. The pure logic of the residents screen - when the card form says that the change opens the 7-day watch (review
// recommendation 4a), and what the card shows of a running week (the management's view). Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-privacy-phone-swap-2730.spec.ts
// Invented data only.

const week = (o: Partial<TenantNumberWatch> = {}): TenantNumberWatch => ({
  changed_at: '2026-12-18T08:00:00Z', until: '2026-12-25T08:00:00Z', changed_by_you: false, same_person_at: null, ...o,
});

test.describe('TENANTS-PRIVACY-PHONE-SWAP-2730 pure logic', () => {
  test('only a NEW number on an existing card opens the watch week (not a new card, not a removed number, not an untouched one)', () => {
    expect(opensNumberWatch(false, { ...formOf(), phone: '050-000-0177' })).toBe(true);
    expect(opensNumberWatch(true, { ...formOf(), phone: '050-000-0177' })).toBe(false);
    expect(opensNumberWatch(false, { ...formOf(), clearPhone: true })).toBe(false);
    expect(opensNumberWatch(false, { ...formOf(), phone: '   ' })).toBe(false);
    expect(opensNumberWatch(false, formOf())).toBe(false);
  });

  test('the card shows the week: the one who changed the number never confirms "the same resident"; another manager may', () => {
    expect(numberWatchState(null, true)).toBe('none');
    expect(numberWatchState(undefined, true)).toBe('none');
    expect(numberWatchState(week(), true)).toBe('confirm');
    expect(numberWatchState(week({ changed_by_you: true }), true)).toBe('mine');
    expect(numberWatchState(week(), false)).toBe('view');
    expect(numberWatchState(week({ same_person_at: '2026-12-19T09:00:00Z' }), true)).toBe('same');
    expect(numberWatchState(week({ same_person_at: '2026-12-19T09:00:00Z', changed_by_you: true }), false)).toBe('same');
  });
});
