import { test, expect } from '@playwright/test';
import { cancelEventBody } from '../src/api/calendars';

// CALENDAR-REST-2850: what the cancel of the calendars screens names. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-calendar-rest-2850.spec.ts

test('a cancel names one date, the whole series, or a single booking', () => {
  expect(cancelEventBody(4, '2026-11-10T12:00')).toEqual({ revision: 4, scope: 'occurrence', occurrence_start: '2026-11-10T12:00' });
  expect(cancelEventBody(4, undefined, true), 'the whole series is named: a date that was moved has an entry of its own').toEqual({ revision: 4, scope: 'series' });
  expect(cancelEventBody(4), 'a single booking, or a displaced date that got another time: that entry alone').toEqual({ revision: 4 });
});
