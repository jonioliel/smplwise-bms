import { expect, test } from '@playwright/test';
import { ApiError } from '../src/api/client';
import { commandHold, holdText, nvrChangeWord } from '../src/screens/nvr-system-logic';
import { exportCoverageText } from '../src/screens/export-coverage';
import { STATUS_HE } from '../src/screens/nvr-cameras-edit';
import { failureOutcome } from '../src/components/media-command';

// FIX-VD4-2572 (docs/changes/FIX-VD4-2572.md): the screens' words for the answers FIX-VIDEO3-2571 added on the server - the held second
// reboot / disk check, a settled "did not take effect" change row, a change whose answer was lost, the reason of a partial export
// estimate, and a multimedia command whose answer was lost. Node only (pure helpers).

const err = (status: number, code: string, details: Record<string, unknown> = {}) =>
  new ApiError(status, { code, user_message: code, retryable: false, correlation_id: '', details });

test('a settled change row says "not applied", never "failed"; an unknown one says check on site', () => {
  expect(nvrChangeWord({ status: 'no_effect' })).toBe('לא נקלט · ה־NVR מחזיק את הערך הקודם');
  expect(nvrChangeWord({ status: 'unknown' })).toBe('לא ידוע · לבדוק במקום');
  expect(nvrChangeWord({ status: 'applied' })).toBe('בוצע');
  expect(nvrChangeWord({ status: 'failed' })).toBe('נכשל');
});

test('the server held a second reboot / disk check: an amber wait, not a failure', () => {
  expect(commandHold(err(429, 'rate_limited', { retry_after_s: 250, scope: 'recorder', recorder_id: 'nvr-1' }))).toBe(250);
  expect(commandHold(err(429, 'rate_limited', { retry_after_s: 119.2, scope: 'disk' }))).toBe(120);
  expect(commandHold(err(429, 'rate_limited', { retry_after_s: 3, scope: 'user' }))).toBeNull(); // another limit: the ordinary refusal
  expect(commandHold(err(504, 'action_outcome_unknown', { outcome: 'unknown' }))).toBeNull();
  expect(commandHold(new Error('x'))).toBeNull();
  const line = holdText('הפעלה מחדש', 250);
  expect(line).toContain('הפעלה מחדש:');
  expect(line).toContain('לא נשלחה פקודה נוספת');
  expect(line).toContain('5 דק׳');
});

test('a stream change whose answer was lost is worded, never the raw code', () => {
  expect(STATUS_HE.unknown).toBe('לא ידוע · לבדוק במקום');
});

test('a partial export estimate says why', () => {
  expect(exportCoverageText({ coverage: 'complete', coverage_reason: '' })).toEqual({ label: 'כיסוי מלא', reason: null });
  expect(exportCoverageText({ coverage: 'partial', coverage_reason: 'repeated_window' }).reason).toContain('שעון חורף');
  expect(exportCoverageText({ coverage: 'partial', coverage_reason: 'repeated_hour' }).reason).toContain('משוערים');
  expect(exportCoverageText({ coverage: 'partial' })).toEqual({ label: 'כיסוי חלקי', reason: null }); // an older server: no reason
});

test('a multimedia command whose answer was lost is "not confirmed", never "refused"', () => {
  expect(failureOutcome('action_outcome_unknown')).toBe('not_confirmed');
  expect(failureOutcome('rate_limited')).toBe('rate_limited');
  expect(failureOutcome('ha_unavailable')).toBe('refused');
  expect(failureOutcome(null)).toBe('refused');
});
