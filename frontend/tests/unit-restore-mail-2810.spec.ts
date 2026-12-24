import { test, expect } from '@playwright/test';
import { leftOutText, mailLeftText } from '../src/api/backup';
import { DEFAULT_SETTINGS } from '../src/api/notifications';
import { mailDraftDirty, mailDraftOf, mailWaitingDone } from '../src/components/notify-logic';

// RESTORE-KEEPS-REMOVED-2810: the addresses of the outgoing mail that wait for an approval after a restore, and what the restore says of them. No browser page.

const base = DEFAULT_SETTINGS();
const saved = { ...base, email: { ...base.email, recipients: ['a@example.net'], waiting: ['b@example.net', 'c@example.net'] } };

test('an approved address goes among the recipients, a removed one goes, and the form is not saved yet', () => {
  const draft = mailDraftOf(saved);
  expect(mailDraftDirty(draft, saved)).toBe(false);
  const approved = mailWaitingDone(draft, 'b@example.net', true);
  expect([approved.recipients, approved.waiting]).toEqual(['a@example.net, b@example.net', 'c@example.net']);
  const off = mailWaitingDone(approved, 'c@example.net', false);
  expect([off.recipients, off.waiting]).toEqual(['a@example.net, b@example.net', '']);
  expect(mailDraftDirty(mailWaitingDone(draft, 'c@example.net', false), saved)).toBe(true);
});

test('the end of the restore says what stayed out and what waits, and nothing when nothing did', () => {
  expect(mailLeftText()).toBe('');
  expect(mailLeftText({ left: 0, waiting: 0 })).toBe('');
  expect(mailLeftText({ left: 1, waiting: 2 })).toBe(' · כתובת אחת לא חזרה לדואר היוצא, כי הוסרה מאז הגיבוי · 2 כתובות בדואר היוצא מחכות לאישור');
  expect(leftOutText({ given_up: 1 })).toBe(' · לא הוחזרו, כי היום רשום אחרת: החלטה אחת שאין צורך בחשבון');
});
