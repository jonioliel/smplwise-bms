import { expect, test } from '@playwright/test';
import { matrixGroups } from '../src/components/notify-logic';
import { BILL_SOURCES } from '../src/api/notifications';
import { ApiError } from '../src/api/client';
import { blankHow, howBody, howFormOf, payAsk } from '../src/electricity/how-to-pay';

// PAY-DETAILS-CONFIRM-2800: what the server asks before where the customers pay is changed - plain logic, no DOM.
const CHANGES = [{ field: 'account', from: '12-0000000', to: '34-0000000' }];
const asks = (details: object = {}, code = 'pay_details_need_confirm') => new ApiError(409, { code, user_message: '', retryable: false, correlation_id: '', details: { changes: CHANGES, confirm: 'c'.repeat(32), ...details } });

test('the question of the server is told from every other answer', () => {
  expect(payAsk(asks())).toEqual({ changes: CHANGES, confirm: 'c'.repeat(32) });
  for (const other of [undefined, null, new Error('x'), asks({}, 'revision_conflict'), asks({ changes: [] }), asks({ changes: undefined }), asks({ confirm: '' }), asks({ confirm: 7 })]) expect(payAsk(other)).toBeNull();
});

test('the setting is sent only when it was changed, with or without the details', () => {
  const saved = { ...blankHow(), account: '12-0000000', updated_at: null, updated_by: null };
  const form = howFormOf(saved)!;
  expect(howBody(form, saved, 'ask', 'ask')).toEqual({});
  expect(howBody(form, saved, 'log', 'ask')).toEqual({ pay_confirm: 'log' });
  expect(howBody({ ...form, account: '34-0000000' }, saved, 'ask', 'ask')).toEqual({ how_to_pay: { ...form, account: '34-0000000' } });
  expect(howBody(form, saved, 'ask', undefined), 'a server without the setting').toEqual({});
});

test('the notice has its line in the notification settings when the server lists it', () => {
  const [s] = BILL_SOURCES;
  const policy = { source: 'billing.pay_details_changed' } as Parameters<typeof matrixGroups>[0][number];
  expect(matrixGroups([policy], BILL_SOURCES)).toEqual([expect.objectContaining({ category: 'security', rows: [{ info: s, policy }] })]);
  expect(matrixGroups([], BILL_SOURCES)).toEqual([]);
});
