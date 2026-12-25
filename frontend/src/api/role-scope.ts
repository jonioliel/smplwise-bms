/** CUSTOMER-ROLE-BUILDING-2810: what a role can be given for. A role with a permission over the customers is given for the whole installation, a
 * site or a building, and for nothing smaller (`GIVEN_FOR` and `refuse_smaller` of services/customer_rights.py): the pickers offer nothing the
 * server refuses. Pure (unit-role-scope-2810.spec.ts). */
const CUSTOMERS = ['customers.manage', 'customers.bills'];
const GIVEN_FOR = ['installation', 'site', 'building'];

export const forCustomers = (role: { permissions: readonly string[] } | undefined): boolean => !!role && role.permissions.some((p) => CUSTOMERS.includes(p));

export const scopesFor = <S extends { type: string }>(customers: boolean, scopes: S[]): S[] => (customers ? scopes.filter((s) => GIVEN_FOR.includes(s.type)) : scopes);

/** The scope (`type:id`) once this role is picked or its form is opened: the same one when the role can be given for it, otherwise none, for the
 * person to choose. Never a wider one by itself. */
export const keptScope = (customers: boolean, scope: string): string => (!customers || GIVEN_FOR.includes(scope.split(':')[0] ?? '') ? scope : '');
