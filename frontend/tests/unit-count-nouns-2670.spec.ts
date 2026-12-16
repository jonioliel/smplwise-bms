import { expect, test } from '@playwright/test';
import { counted, fill, oneOr } from '../src/i18n/core';
import { plural as homePlural } from '../src/home/home-p2-ui';
import { plural as homeP3Plural } from '../src/home/home-p3-logic';
import { countLabel } from '../src/screens/plan-studio-panel';
import { summaryText } from '../src/components/self-heal-logic';
import { tf } from '../src/i18n/he';
import { pt } from '../src/i18n/access-people';
import { cdt } from '../src/i18n/camera-discovery';
import { dwt } from '../src/i18n/door-windows';
import { ix } from '../src/i18n/insights';
import { sot } from '../src/i18n/wiskey-station-ops';
import { wpt } from '../src/i18n/wiskey-package';
import { nmt } from '../src/i18n/notify-matrix';

// COUNT-NOUNS-2670: a count of one with no noun after it took the masculine ("{n} נסגרו" -> "1 נסגר"), which reads wrong for a request, a camera,
// a door or a station; those texts now write the noun. The plural helpers of the home, the plan studio and the multimedia groups wrote
// `${n} ${many}` themselves and did not know the Hebrew dual. The guard (scripts/count_forms_check.mjs, run by unit-count-forms-2660) keeps
// both out from now on.

const ZERO = { watching: 0, rebooting: 0, escalated: 0, attempts_24h: 0, recovered_24h: 0, escalated_24h: 0 };

test('the plural helpers know the Hebrew dual and keep their wording for one', () => {
  for (const [name, plural] of [['shared', oneOr], ['home', homePlural], ['home p3', homeP3Plural], ['plan studio', countLabel]] as const) {
    expect(plural(2, 'שעה אחת', 'שעות'), name).toBe('שעתיים');
    expect(plural(2, 'יום אחד', 'ימים'), name).toBe('יומיים');
    expect(plural(1, 'מתנגן בחדר אחד', 'חדרים מנגנים'), name).toBe('מתנגן בחדר אחד');
    expect(plural(2, 'קיר אחד', 'קירות'), name).toBe('2 קירות');
    expect(plural(5, 'מזגן אחד פועל', 'מזגנים פועלים'), name).toBe('5 מזגנים פועלים');
    expect(plural(0, 'תריס אחד', 'תריסים'), name).toBe('0 תריסים');
  }
});

test('the words the guard found beside a number take the count form', () => {
  expect(counted(1, 'סוגי פעולה פעילים')).toBe('סוג פעולה אחד פעיל');
  expect(counted(1, 'action classes on')).toBe('1 action class on');
  expect(fill('{n} התראות חדשות', { n: 1 })).toBe('התראה אחת חדשה');
  expect(fill('{n} זיהויים חדשים', { n: 1 })).toBe('זיהוי אחד חדש');
  expect(fill('{n} פריטי תנועה חדשים', { n: 1 })).toBe('פריט תנועה אחד חדש');
  expect(counted(1, 'כניסות נדחו')).toBe('כניסה אחת נדחתה');
  expect(counted(1, 'entries denied')).toBe('1 entry denied');
  expect(counted('1', 'התראות מים')).toBe('התראת מים אחת');
  expect(counted('1', 'דרישות תשלום')).toBe('דרישת תשלום אחת');
  expect(counted('\u200E1', 'התקנים')).toBe('התקן אחד');
  expect(counted('\u200E12', 'התקנים')).toBe('\u200E12 התקנים');
  expect(counted(1, 'התנעות')).toBe('התנעה אחת');
  expect(counted(2, 'שניות')).toBe('2 שניות');
  expect(counted('1,234', 'פתיחות')).toBe('1,234 פתיחות');
});

test('a count of one names what it counts: cameras of the automatic restart', () => {
  expect(summaryText({ ...ZERO, escalated: 1 })).toBe('מצלמה אחת הועברה לטיפול');
  expect(summaryText({ ...ZERO, attempts_24h: 3, recovered_24h: 1, escalated_24h: 1 })).toBe('ב־24 שעות: 3 אתחולים · מצלמה אחת חזרה · מצלמה אחת הועברה לטיפול');
  expect(summaryText({ ...ZERO, attempts_24h: 3, recovered_24h: 2 })).toBe('ב־24 שעות: 3 אתחולים · 2 מצלמות חזרו · 0 מצלמות הועברו לטיפול');
});

test('a count of one names what it counts: messages, cameras, doors, alerts, requests, stations, checks, items', () => {
  expect(pt('msg.bulk_failed', { n: 1 })).toBe(' · הודעה אחת לא נשלחה');
  expect(pt('msg.bulk_failed', { n: 3 })).toBe(' · 3 הודעות לא נשלחו');
  expect(cdt('summaryIdentify', { ok: 2, waiting: 0, bad: 1 }, 'he')).toBe('2 זוהו ומוכנות · 0 ממתינות · 1 לא מזוהה');
  expect(cdt('summaryIdentify', { ok: 1, waiting: 1, bad: 3 }, 'he')).toBe('1 זוהתה ומוכנה · 1 ממתינה · 3 לא מזוהות');
  expect(dwt('emResult', { ok: 1, total: 1 }, 'he')).toBe('אושרו 1 מתוך 1 דלתות'); // RELEASE-2660-FIX: a total after "מתוך"
  expect(dwt('emResult', { ok: 3, total: 5 }, 'he')).toBe('אושרו 3 מתוך 5 דלתות');
  expect(dwt('emResultDrill', { ok: 0, total: 2 }, 'he')).toBe('תרגיל: אושרו 0 מתוך 2 דלתות');
  expect(tf('generator.alerts.acked', { n: 1 })).toBe('התראה אחת אושרה');
  expect(ix('closedOfTickets', { n: 1 }, 'he')).toBe('בקשה אחת נסגרה');
  expect(ix('closedOf', { n: 1 }, 'he'), 'incidents: masculine').toBe('1 נסגר');
  expect(fill(sot().bulk.selected, { n: 1 })).toBe('עמדה אחת נבחרה');
  expect(fill(sot().bulk.summary, { ok: 1, failed: 1, not_sent: 1, unknown: 1 })).toBe('הצליחו: 1 · נכשלו: 1 · לא נשלחו: 1 · ללא תשובה: 1');
  expect(wpt('acceptance', { passed: 1, not_run: 1 }, 'he')).toBe('בדיקה אחת עברה, בדיקה אחת לא הורצה');
  expect(wpt('acceptance', { passed: 12, not_run: 2 }, 'he')).toBe('12 בדיקות עברו, 2 בדיקות לא הורצו');
  expect(nmt('digestHidden', { n: 1 }, 'he')).toBe('ועוד פריט אחד שאינו גלוי לך');
});

test('the English of the changed texts reads as before', () => {
  expect(cdt('summaryIdentify', { ok: 2, waiting: 0, bad: 1 }, 'en')).toBe('2 identified and ready · 0 waiting · 1 not identified');
  expect(dwt('emResult', { ok: 1, total: 1 }, 'en')).toBe('1 of 1 confirmed');
  expect(ix('closedOfTickets', { n: 1 }, 'en')).toBe('1 closed');
  expect(wpt('acceptance', { passed: 1, not_run: 1 }, 'en')).toBe('Tests: 1 passed, 1 not run');
  expect(nmt('digestHidden', { n: 1 }, 'en')).toBe('and 1 more not visible to you');
});
