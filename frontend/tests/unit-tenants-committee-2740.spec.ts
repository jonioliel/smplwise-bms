import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TAB_PERMISSIONS, applyNoticesHidden, visibleTabs, type Can } from '../src/shell/nav';
import { TENANTS_SCREENS, TENANTS_TABS, TENANTS_TAB_PERMISSIONS, applyTenants } from '../src/tenants/shell';
import { tenantsWord } from '../src/i18n/tenants';
import { en as COMMITTEE_EN } from '../src/i18n/lang/en/i18n/msg/tenants-committee';
import { en as SCREENS_EN } from '../src/i18n/lang/en/i18n/tenants-screens';
import {
  COMMITTEE_STEPS, POWER_GROUPS, POWER_ROWS, lockOf, mayApprove, pageOf, phoneState, powersOn, rowsFor,
} from '../src/tenants/committee-logic';
import { committeePanels, registerCommitteePanel, resetCommitteePanels } from '../src/tenants/committee-panels';
import { kindWords, wordsKind } from '../src/tenants/committee-words';
import type { TenantCommitteeSetting } from '../src/api/generated/wire-tenants-committee';

// TENANTS-COMMITTEE-SCREEN-2740 (docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md; design docs/changes/CR-TENANTS-1B-2740.md section 9):
// the pure logic of the "committee and permissions" tab - the rows of "what the committee may do" and who may change each, a member's
// phone state, the paging that keeps the screen from scrolling, the third column's panel registry, the tab for the authorised only, and
// the site kind's words. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-committee-2740.spec.ts
// Invented data only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const holder = (...perms: string[]): Can => (p) => perms.includes(p);
const setting = (o: Partial<TenantCommitteeSetting>): TenantCommitteeSetting => ({
  key: 'committee.app', value: false, default: false, type: 'bool', who: 'mgmt', per_building: true, overridden: false, may_change: true,
  locked: false, ...o,
});
// the server's committee keys on the screen (services/tenants/committee.py SCREEN_KEYS, without the locked door key)
const SERVER_KEYS = ['committee.app', 'committee.app_devices', 'committee.app_messages_per_day', 'committee.app_links', 'committee.messages', 'committee.payments',
  'committee.phones', 'committee.file', 'committee.schedules', 'committee.schedules_by', 'committee.schedules_devices',
  'committee.schedules_per_day', 'committee.undo_hours'];

test.describe('TENANTS-COMMITTEE-SCREEN-2740 pure logic', () => {
  test('every committee setting has exactly one row; the role rows and the door rows are where the change request puts them', () => {
    expect(POWER_GROUPS).toEqual(['app', 'residents', 'schedules', 'access']);
    const all = POWER_GROUPS.flatMap((g) => POWER_ROWS[g]);
    const keys = all.flatMap((r) => (r.kind === 'setting' ? [r.key] : []));
    expect([...keys].sort()).toEqual([...SERVER_KEYS].sort());
    expect(all.filter((r) => r.kind === 'role').map((r) => (r.kind === 'role' ? r.id : ''))).toEqual(['cards', 'charges']);
    expect(POWER_ROWS.access.map((r) => r.kind)).toEqual(['door', 'door']); // the door rows: a group of their own, always locked
    // a group stays short enough for a tablet and a phone without scrolling
    for (const g of POWER_GROUPS) expect(POWER_ROWS[g].length).toBeLessThanOrEqual(5);
  });

  test('a locked row names who may change it; a door row is always locked', () => {
    expect(lockOf(setting({ may_change: true }))).toBe('');
    expect(lockOf(setting({ may_change: false, who: 'sys' }))).toBe('sys');
    expect(lockOf(setting({ may_change: false, who: 'mgmt' }))).toBe('mgmt');
    expect(lockOf(setting({ may_change: true, locked: true }))).toBe('door');
    expect(lockOf(undefined)).toBe('mgmt');
  });

  test('"n of m on" counts the switches and choices, never the numbers or the door', () => {
    const list = [
      setting({ key: 'committee.app', value: true }), setting({ key: 'committee.messages', value: false }),
      setting({ key: 'committee.payments', type: 'choice', value: 'nobody' }), setting({ key: 'committee.schedules', type: 'choice', value: 'immediate' }),
      setting({ key: 'committee.undo_hours', type: 'int', value: 24 }), setting({ key: 'phase1b.door', type: 'choice', value: 'off', locked: true }),
    ];
    expect(powersOn(list)).toEqual({ on: 2, of: 4 });
  });

  test('a member\'s phones in one word, and only an active phone that is not approved yet can be approved', () => {
    const d = (committee: string, state = 'active') => ({ id: committee + state, kind: 'android' as const, label: '', state: state as 'active', committee: committee as 'none' });
    expect(phoneState({ devices: [] })).toBe('none');
    expect(phoneState({ devices: [d('none')] })).toBe('unapproved');
    expect(phoneState({ devices: [d('none'), d('pending')] })).toBe('pending');
    expect(phoneState({ devices: [d('pending'), d('approved')] })).toBe('approved');
    expect(mayApprove({ state: 'active', committee: 'none' })).toBe(true);
    expect(mayApprove({ state: 'active', committee: 'pending' })).toBe(true);
    expect(mayApprove({ state: 'active', committee: 'approved' })).toBe(false);
    expect(mayApprove({ state: 'pending_approval', committee: 'none' })).toBe(false);
  });

  test('the members page: twelve members page instead of scrolling, and a page past the end is clamped', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => i);
    expect(pageOf(twelve, 1, 4)).toEqual({ rows: [0, 1, 2, 3], page: 1, pages: 3 });
    expect(pageOf(twelve, 9, 4)).toEqual({ rows: [8, 9, 10, 11], page: 3, pages: 3 });
    expect(pageOf([], 1, 4)).toEqual({ rows: [], page: 1, pages: 1 });
    expect(rowsFor(900, false)).toEqual({ members: 4, activity: 5 }); // five rows of "recently done" (CR section 9) where they fit
    expect(rowsFor(768, false)).toEqual({ members: 3, activity: 3 });
    expect(rowsFor(844, true)).toEqual({ members: 3, activity: 3 });
    expect(rowsFor(640, true)).toEqual({ members: 2, activity: 2 });
    expect(COMMITTEE_STEPS).toEqual(['committee', 'powers', 'items']);
  });

  test('the third column\'s registry: empty until row SCHEDULES registers a panel; ordered; filtered by the caller\'s permissions', () => {
    resetCommitteePanels();
    const can = { manage: true, expose: false, approve: false };
    expect(committeePanels(can)).toEqual([]);
    const load = () => Promise.resolve();
    registerCommitteePanel({ id: 'b', tag: 'x-b', order: 20, load });
    registerCommitteePanel({ id: 'a', tag: 'x-a', order: 10, load, need: ['expose', 'approve'] });
    registerCommitteePanel({ id: 'c', tag: 'x-c', order: 5, load, need: ['manage'] });
    expect(committeePanels(can).map((p) => p.id)).toEqual(['c', 'b']);
    expect(committeePanels({ manage: false, expose: true, approve: false }).map((p) => p.id)).toEqual(['a', 'b']);
    registerCommitteePanel({ id: 'b', tag: 'x-b2', order: 1, load }); // the same id again replaces it
    expect(committeePanels(can).map((p) => p.tag)).toEqual(['x-b2', 'x-c']);
    resetCommitteePanels();
  });

  test('the tab is offered only to a holder of one of the three permissions - never to a committee member at a computer', () => {
    applyNoticesHidden(true);
    applyTenants(true);
    expect(Object.keys(TENANTS_SCREENS)).toContain('committee');
    expect(TENANTS_TAB_PERMISSIONS['#/tenants/committee']).toEqual(['tenants.committee.manage', 'tenants.committee.expose', 'tenants.committee.approve']);
    expect(TAB_PERMISSIONS['#/tenants/committee']).toEqual(TENANTS_TAB_PERMISSIONS['#/tenants/committee']);
    expect(TENANTS_TABS.map((t) => t.id).slice(-2)).toEqual(['committee', 'board']);
    for (const p of ['tenants.committee.manage', 'tenants.committee.expose', 'tenants.committee.approve']) {
      expect(visibleTabs(TENANTS_TABS, true, holder(p)).map((t) => t.id)).toEqual(['committee', 'board']);
    }
    const committeeRole = holder('tenants.view', 'tenants.committee', 'tenants.inbox.committee', 'tenants.messages.send');
    expect(visibleTabs(TENANTS_TABS, true, committeeRole).map((t) => t.id)).not.toContain('committee');
    applyTenants(true, 'commercial');
    expect(TENANTS_TABS.find((t) => t.id === 'committee')?.label).toBe('נציגות והרשאות');
    applyTenants(true, 'residential');
    expect(TENANTS_TABS.find((t) => t.id === 'committee')?.label).toBe('ועד והרשאות');
    expect(tenantsWord('committeeTab', 'commercial', 'en')).toBe('Representatives and permissions');
  });

  test('a commercial site says נציגות where the texts say ועד (whole words only)', () => {
    wordsKind('commercial');
    expect(kindWords('הרשאות הוועד · מצב ועד · תפקיד בוועד')).toBe('הרשאות הנציגות · מצב נציגות · תפקיד בנציגות');
    expect(kindWords('מועד התשלום')).toBe('מועד התשלום');
    wordsKind('residential');
    expect(kindWords('מצב ועד')).toBe('מצב ועד');
  });

  test('every text of the tab has its English, and every new setting has its label in both languages', () => {
    const src = ['tenants-committee.ts', 'committee-words.ts'].map((f) => fs.readFileSync(path.join(HERE, '../src/tenants', f), 'utf8')).join('\n');
    const keys = [...src.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));
    expect(keys.length).toBeGreaterThan(50);
    const en = COMMITTEE_EN as Record<string, string>;
    expect(keys.filter((k) => !en[k])).toEqual([]);
    expect(Object.values(en).filter((v) => /[֐-׿]/.test(v))).toEqual([]);
    const screens = SCREENS_EN as Record<string, string>;
    for (const k of SERVER_KEYS) expect(screens[`k.${k}`], k).toBeTruthy();
    expect(screens['k.phase1b.committee_schedules']).toBeUndefined();
  });
});
