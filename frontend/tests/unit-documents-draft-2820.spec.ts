import { test, expect } from '@playwright/test';
import { changedFields, rebase, take, type Facts } from '../src/tenants/documents-draft';

// DOCUMENTS-OFFICE-2820: two people correct one document (src/tenants/documents-draft.ts). What this person did not touch is the document's as
// it is now, and what both changed is chosen, never decided by who pressed last.
const facts = (over: Partial<Facts> = {}): Facts => ({ title: 'תקנון', kind: 'rules', ask: true, rule: 'all', floors: [], units: [], ...over });

test('only what differs is a change; the order of floors is not one', () => {
  expect(changedFields(facts(), facts())).toEqual([]);
  expect(changedFields(facts({ title: 'א' }), facts({ title: ' א ' }))).toEqual([]);
  expect(changedFields(facts({ floors: ['f1', 'f2'] }), facts({ floors: ['f2', 'f1'] }))).toEqual([]);
  expect(changedFields(facts(), facts({ title: 'ב', kind: 'guide', ask: false, floors: ['f1'] }))).toEqual(['title', 'kind', 'ask', 'audience']);
});

test('a name corrected here, an audience narrowed there: both stay', () => {
  const r = rebase(facts(), facts({ title: 'תקנון הבית' }), facts({ rule: 'owners' }));
  expect(r.draft).toEqual(facts({ title: 'תקנון הבית', rule: 'owners' }));
  expect(r.theirs).toEqual(['audience']);
  expect(r.both).toEqual([]);
});

test('the audience changed on both sides: the narrower one of the document stands until somebody chooses', () => {
  const mine = facts({ rule: 'tenants', floors: ['f1'] });
  const now = facts({ rule: 'owners' });
  const r = rebase(facts(), mine, now);
  expect(r.both).toEqual(['audience']);
  expect(r.draft).toEqual(now);
  expect(take('audience', mine, r.draft)).toEqual(facts({ rule: 'tenants', floors: ['f1'] }));
  // the same change on both sides is no conflict
  expect(rebase(facts(), now, now)).toEqual({ draft: now, theirs: [], both: [] });
});
