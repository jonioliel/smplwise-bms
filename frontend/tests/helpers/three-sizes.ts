import { test } from '@playwright/test';

/** The three sizes of a spec that sets them itself; the tablet and the phone project of the gate would only draw them again. */
export const THREE_SIZES = [
  { id: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { id: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true } },
  { id: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
];
export const inOneProject = (): void => test.beforeEach(() => test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own three sizes'));
