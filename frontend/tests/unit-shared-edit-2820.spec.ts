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
