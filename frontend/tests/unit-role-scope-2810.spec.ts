import { test, expect } from '@playwright/test';
import { forCustomers, keptScope, scopesFor } from '../src/api/role-scope';
import { draftProblems, emptyDraft } from '../src/screens/ha-users-logic';

// CUSTOMER-ROLE-BUILDING-2810: a role over the customers is offered for the installation, a site and a building, and picking it never widens a scope.

const SCOPES = [{ type: 'installation', id: '*' }, { type: 'site', id: 's' }, { type: 'building', id: 'b' }, { type: 'floor', id: 'f' }, { type: 'camera', id: 'c' }];

test('which roles', () => {
  expect(forCustomers({ permissions: ['tenants.view', 'customers.manage'] })).toBe(true);
  expect(forCustomers({ permissions: ['customers.bills'] })).toBe(true);
  expect(forCustomers({ permissions: ['energy.bills'] })).toBe(false);
  expect(forCustomers(undefined)).toBe(false);
});

test('what is offered', () => {
  expect(scopesFor(true, SCOPES).map((s) => s.type)).toEqual(['installation', 'site', 'building']);
  expect(scopesFor(false, SCOPES)).toEqual(SCOPES);
});

test('another role keeps a scope it can be given for, and otherwise waits for a choice', () => {
  for (const scope of ['installation:*', 'site:s', 'building:b']) expect(keptScope(true, scope)).toBe(scope);
  for (const scope of ['floor:f', 'camera:c', '']) expect(keptScope(true, scope)).toBe('');
  expect(keptScope(false, 'floor:f')).toBe('floor:f');
});

test('a user of the home system is not made without a scope', () => {
  expect(draftProblems({ ...emptyDraft('customers_manager'), scope: '' }).scope).toBe('e_scope');
  expect(draftProblems(emptyDraft()).scope).toBeUndefined();
});
