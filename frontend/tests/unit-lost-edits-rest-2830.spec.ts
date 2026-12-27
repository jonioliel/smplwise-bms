import { test, expect } from '@playwright/test';
import { blankTarget } from '../src/api/backup-offbox';
import { flatTarget, targetFields, targetOf } from '../src/components/offbox-edit';
import { SharedEdit, part } from '../src/components/shared-edit';
import { policyChange } from '../src/home/policy-change';
import { DELIVERY_FIELDS, deliveryForm } from '../src/insights/delivery-edit';
import { beginEdit, draftOf, flatDraft, typed, widen } from '../src/messaging/accounts-edit';
import type { Draft } from '../src/messaging/accounts-model';

// LOST-EDITS-REST-2830: the forms of the row as flat forms of components/shared-edit.ts. Every name is invented.
const PACING = { min_gap_s: 5, jitter_s: 2, per_hour: 20, per_day: 100, per_recipient_hour: 3, per_recipient_danger_hour: 20, hold_when_down_min: 30 };
const DRAFT: Draft = {
  accounts: [{ key: 'entry:A', kind: 'discovered', label: 'Office', shared_outside: false, pacing: PACING },
    { key: 'manual:b', kind: 'manual', label: '', shared_outside: true, pacing: PACING, account: '123', status_entity_id: null }],
  uses: { 'tickets.messages': 'entry:A', 'tickets.messages@dept:d1': null },
};

test('a draft and a target come back from the flat form as they were', () => {
  expect(draftOf(flatDraft(DRAFT), DRAFT)).toEqual(DRAFT);
  const t = blankTarget('sftp');
  expect(targetOf(flatTarget(t))).toEqual({ name: t.name, enabled: t.enabled, config: { ...t.config, port: '22' }, retention: t.retention });
});

test('a port that was typed again is not a change, and another setting of the other one comes in', () => {
  const t = { ...blankTarget('sftp'), name: 'NAS' };
  const edit = new SharedEdit(targetFields(flatTarget(t)), flatTarget(t));
  edit.set(flatTarget({ ...t, config: { ...t.config, port: '22', username: 'arx' } }));
  expect(edit.changed).toEqual(['config.username']);
  edit.moved(flatTarget({ ...t, retention: { ...t.retention, keep_last: 9 } }));
  expect([edit.both, edit.theirs]).toEqual([[], ['retention.keep_last']]);
  expect(targetOf(edit.draft)).toMatchObject({ config: { username: 'arx' }, retention: { keep_last: 9 } });
});

test('an account that somebody else added joins the draft, and one that I removed stays removed', () => {
  const mine: Draft = { ...DRAFT, accounts: DRAFT.accounts.slice(0, 1) };
  const now: Draft = { ...DRAFT, accounts: [...DRAFT.accounts, { ...DRAFT.accounts[1], key: 'manual:c', label: 'New' }] };
  const edit = widen(beginEdit(DRAFT), mine, now);
  typed(edit, mine);
  edit.moved(flatDraft(now));
  expect(edit.both).toEqual([]);
  expect(draftOf(edit.draft, now).accounts.map((a) => a.key)).toEqual(['entry:A', 'manual:c']);
});

test('an account that I removed is not back in the form after the save', () => {
  const mine: Draft = { ...DRAFT, accounts: DRAFT.accounts.slice(0, 1) };
  const edit = beginEdit(DRAFT);
  typed(edit, mine);
  expect(edit.changed.every((f) => f.startsWith('acc|manual:b|'))).toBe(true);
  edit.saved(flatDraft(mine), flatDraft(mine));
  expect([edit.changed, draftOf(edit.draft, mine)]).toEqual([[], mine]);
});

test('a press on a person\'s card sends only what changed, with the value it was pressed on', () => {
  const row = { home_only: true, kiosk: false, kiosk_area_id: null, rooms: null, modules: ['lights'], building_id: undefined };
  expect(policyChange(row, { home_only: false, kiosk: false })).toEqual({ changes: { home_only: false }, was: { home_only: true } });
  expect(policyChange(row, { rooms: ['a'] })).toEqual({ changes: { rooms: ['a'] }, was: { rooms: null } });
  expect(policyChange(row, { modules: null })).toEqual({ changes: { modules: null }, was: { modules: ['lights'] } });
  expect(policyChange(row, { building_id: 'b1' })).toEqual({ changes: { building_id: 'b1' }, was: { building_id: null } });
  expect(policyChange(row, { building_id: '', kiosk: false })).toBeNull();
});

test('the monthly delivery: a person that I added stays beside the one that the other manager added', () => {
  const config = { enabled: false, enabled_at: null, dom: 1, at: '08:00', lang: 'he' as const, email: false, whatsapp: false, users: [], email_users: ['a'], attach_pdf: true, attach_certificate: false };
  const edit = new SharedEdit(DELIVERY_FIELDS, deliveryForm({ config, viewing: null }));
  edit.set({ email_users: ['a', 'b'], dom: 5 });
  expect(part(DELIVERY_FIELDS, edit.changed, edit.draft)).toEqual({ dom: 5, email_users: ['a', 'b'] });
  edit.moved(deliveryForm({ config: { ...config, dom: 7, email_users: ['a', 'c'] }, viewing: null }));
  expect(edit.both).toEqual(['dom']);
  expect(edit.draft).toMatchObject({ dom: 7, email_users: ['a', 'c', 'b'] });
  edit.choose('dom', 'mine');
  expect([edit.ready, edit.draft.dom]).toEqual([true, 5]);
});
