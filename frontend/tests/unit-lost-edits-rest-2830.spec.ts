import { test, expect } from '@playwright/test';
import { blankTarget } from '../src/api/backup-offbox';
import { flatTarget, targetFields, targetOf } from '../src/components/offbox-edit';
import { SharedEdit } from '../src/components/shared-edit';
import { beginEdit, draftOf, flatDraft, widen } from '../src/messaging/accounts-edit';
import type { Draft } from '../src/messaging/accounts-model';

// LOST-EDITS-REST-2830: the forms of the row as flat forms of components/shared-edit.ts. Every name is invented.
const PACING = { min_gap_s: 5, jitter_s: 2, per_hour: 20, per_day: 100, per_recipient_hour: 3, hold_when_down_min: 30 };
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
  edit.set(flatDraft(mine));
  edit.moved(flatDraft(now));
  expect(edit.both).toEqual([]);
  expect(draftOf(edit.draft, now).accounts.map((a) => a.key)).toEqual(['entry:A', 'manual:c']);
});
