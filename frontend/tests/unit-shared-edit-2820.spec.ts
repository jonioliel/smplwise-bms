import { test, expect } from '@playwright/test';
import { SharedEdit, changedFields, listChange, rebase, take, type EditFields } from '../src/components/shared-edit';

// LOST-EDITS-2820: two people save one form (src/components/shared-edit.ts). What this person did not touch is what is saved now, and what both
// changed is chosen, never decided by who pressed last.
interface Notice { title: string; sound: boolean; rule: string; floors: string[]; people: string[] }
type Field = 'title' | 'sound' | 'audience' | 'people';
const FIELDS: EditFields<Notice, Field> = { title: { of: ['title'] }, sound: { of: ['sound'] }, audience: { of: ['rule', 'floors'] }, people: { of: ['people'], list: true } };
const n = (over: Partial<Notice> = {}): Notice => ({ title: 'הודעה', sound: true, rule: 'all', floors: [], people: ['dana', 'noam'], ...over });

test('only what differs is a change: not spaces, not the order of a list', () => {
  expect(changedFields(FIELDS, n(), n())).toEqual([]);
  expect(changedFields(FIELDS, n({ title: 'א', people: ['a', 'b'] }), n({ title: ' א ', people: ['b', 'a'] }))).toEqual([]);
  expect(changedFields(FIELDS, n(), n({ title: 'ב', sound: false, floors: ['f1'], people: [] }))).toEqual(['title', 'sound', 'audience', 'people']);
});

test('a list with a doubled id is not a list with another one', () => {
  expect(changedFields(FIELDS, n({ people: ['a', 'a'] }), n({ people: ['a', 'b'] }))).toEqual(['people']);
});

test('one corrects the text, the other narrows the audience: both stay', () => {
  const r = rebase(FIELDS, n(), n({ title: 'הודעה חשובה' }), n({ rule: 'owners' }));
  expect(r).toEqual({ draft: n({ title: 'הודעה חשובה', rule: 'owners' }), theirs: ['audience'], both: [] });
});

test('the audience is one field, and what is saved stands until somebody chooses', () => {
  const [mine, now] = [n({ floors: ['f1'] }), n({ rule: 'owners' })];
  const r = rebase(FIELDS, n(), mine, now);
  expect(r).toEqual({ draft: now, theirs: [], both: ['audience'] });
  expect(take(FIELDS, 'audience', mine, r.draft)).toEqual(n({ floors: ['f1'] }));
  expect(rebase(FIELDS, n(), now, now)).toEqual({ draft: now, theirs: [], both: [] }); // the same change twice is no conflict
});

test('a list of people: who was removed stays out, who was added stays in, on both sides', () => {
  const r = rebase(FIELDS, n(), n({ people: ['dana', 'noam', 'rut'] }), n({ people: ['dana', 'gil'] }));
  expect(r.draft.people).toEqual(['dana', 'gil', 'rut']);
  expect(r.both).toEqual([]);
  expect(r.theirs).toEqual(['people']);
  expect(listChange(['dana', 'gil'], r.draft.people)).toEqual({ add: ['rut'], remove: [] });
});

test('an open form: a second press waits for the choice, and a choice by hand counts', () => {
  const form = new SharedEdit(FIELDS, n());
  expect(form.ready).toBe(false);
  form.set({ title: 'שלי', sound: false });
  expect(form.changed).toEqual(['title', 'sound']);
  form.moved(n({ title: 'שלהם' }));
  expect([form.ready, form.both, form.draft.title, form.draft.sound]).toEqual([false, ['title'], 'שלהם', false]);
  form.choose('title', 'mine');
  expect([form.ready, form.draft.title, form.changed]).toEqual([true, 'שלי', ['title', 'sound']]);
  form.moved(n({ title: 'שוב שלהם' }));
  form.set({ title: 'שלישי' });
  expect([form.both, form.ready, form.draft.title]).toEqual([[], true, 'שלישי']);
});

test('a second save by somebody else, while the first is still not chosen, keeps this person\'s value', () => {
  const form = new SharedEdit(FIELDS, n());
  form.set({ title: 'שלי' });
  form.moved(n({ title: 'אחד' }));
  form.moved(n({ title: 'שניים', sound: false }));
  expect([form.both, form.theirs, form.draft.title, form.mine.title]).toEqual([['title'], ['sound'], 'שניים', 'שלי']);
  form.choose('title', 'now');
  expect([form.draft, form.ready]).toEqual([n({ title: 'שניים', sound: false }), false]); // nothing of this person is left to save
});

test('an empty list that means all is chosen, never merged into a short one', () => {
  const fields: EditFields<{ stations: string[] }, 'stations'> = { stations: { of: ['stations'], list: true, emptyIsAll: true } };
  const at = (...stations: string[]) => ({ stations });
  expect(rebase(fields, at('a'), at('a', 'b'), at('a', 'c'))).toEqual({ draft: at('a', 'c', 'b'), theirs: ['stations'], both: [] });
  expect(rebase(fields, at('a'), at('a', 'b'), at())).toEqual({ draft: at(), theirs: [], both: ['stations'] });
  expect(rebase(fields, at('a', 'b'), at('a'), at('b'))).toEqual({ draft: at('b'), theirs: [], both: ['stations'] }); // together they would empty it
});

test('typing while the save is on its way: the typed text stays, and nobody is asked about this person\'s own change', () => {
  const form = new SharedEdit(FIELDS, n());
  form.set({ title: 'א' });
  const sent = form.draft;
  form.set({ title: 'אב' });
  form.saved(sent, n({ title: 'א', sound: false })); // the answer also brings what somebody else saved
  expect([form.draft.title, form.changed, form.both, form.theirs, form.ready]).toEqual(['אב', ['title'], [], ['sound'], true]);
  form.saved(form.draft, form.draft);
  expect([form.changed, form.theirs]).toEqual([[], []]);
});

test('an order that matters is a change, and an empty text is no text', () => {
  const fields: EditFields<{ steps: string[]; note: string | null }, 'steps' | 'note'> = { steps: { of: ['steps'], ordered: true }, note: { of: ['note'] } };
  expect(changedFields(fields, { steps: ['a', 'b'], note: null }, { steps: ['b', 'a'], note: '' })).toEqual(['steps']);
});

test('when the other one ends with this person\'s value there is nothing left to choose', () => {
  const form = new SharedEdit(FIELDS, n());
  form.set({ title: 'שלי' });
  form.moved(n({ title: 'אחר' }));
  form.moved(n({ title: 'שלי' }));
  expect([form.both, form.draft.title, form.changed]).toEqual([[], 'שלי', []]);
});
