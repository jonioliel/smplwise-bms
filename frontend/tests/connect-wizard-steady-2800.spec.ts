import { expect, test } from '@playwright/test';
import { demoFound } from '../src/electricity/connect-mock';
import { installElectricityMock, PERMS, url } from './electricity-mocks';

// A11Y-EXTREME-2800: the line under the list of the wizard says which meter locks "next", and for a reader also on which page it is. What it says
// depends on the page, and the number of the rows of a page depends on the room this line leaves: it must not take more or less room when the meter
// comes into the page or leaves it, or the page draws itself again and again.
//   npx playwright test tests/connect-wizard-steady-2800.spec.ts --project=desktop --workers=1

const WIZ = 'sw-app elec-meters-page elec-connect-wizard';

// a page of a phone holds two to four rows at these heights: the third and the fourth meter come in and go out
for (const [width, letters, wrong] of [[360, 25, 2], [390, 25, 2], [390, 25, 3]] as const) {
  test(`the list stands still when the meter that locks "next" is near the end of the page, ${width}, meter ${wrong + 1}, a name of ${letters}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'one project; the sizes are set here');
    test.setTimeout(240_000);
    const found = demoFound(14);
    const item = found.items[wrong];
    if (item) item.name = 'לוח חשמל ראשי קומה שלישית אגף ב'.padEnd(letters, 'א').slice(0, letters);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 844 });
    await installElectricityMock(page, { perms: PERMS.bills, found });
    await page.goto(url('/infra/electricity/meters?connect=1'));
    const wiz = page.locator(WIZ);
    await wiz.locator('[data-connect-all]').click();
    await wiz.locator('[data-connect-next]').click();
    const names = wiz.locator('[data-connect-name]');
    const pager = wiz.locator('sw-pager button');
    const ref = item?.counter.ref ?? '';
    const row = wiz.locator(`[data-connect-row="${ref}"]`);
    await expect(names.first()).toBeVisible();
    for (let i = 0; i < 14 && !(await row.count()); i++) await pager.last().click();
    await row.locator('[data-connect-name]').fill('');
    await expect(wiz.locator('[data-connect-bad]')).toBeVisible();
    for (let i = 0; i < 14 && (await pager.first().isEnabled()); i++) await pager.first().click();

    /** What the list shows in 30 frames, each state once. */
    const look = () => Promise.race([
      wiz.locator('[data-connect-list]').evaluate(async (list, id) => {
        const seen: string[] = [];
        for (let i = 0; i < 30; i++) {
          await new Promise((r) => requestAnimationFrame(r));
          const rows = [...list.querySelectorAll('[data-connect-row]')].map((r) => r.getAttribute('data-connect-row'));
          const now = `${rows.length} rows, the meter ${rows.indexOf(id) + 1}, ${list.clientHeight}px, the line under it ${list.nextElementSibling?.clientHeight}px`;
          if (!seen.includes(now)) seen.push(now);
        }
        return seen;
      }, ref),
      new Promise<string[]>((r) => { setTimeout(() => r(['the page does not answer']), 15_000); }),
    ]);

    const moved: string[] = [];
    const places = new Set<string>();
    for (let height = 620; height <= 900; height += 6) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);
      let states = await look();
      // a busy machine may still be drawing the new size: what moves the second time does not stop by itself
      if (states.length > 1) states = await look();
      places.add(states[0]?.replace(/, \d+px.*$/, '') ?? '');
      if (states.length !== 1 || states[0] === 'the page does not answer') moved.push(`${height}: ${states.join(' | ')}`);
      if (states[0] === 'the page does not answer') break;
    }
    expect(moved, 'one state in 30 frames at every height').toEqual([]);
    expect([...places].some((p) => p.endsWith('the meter 0')) && [...places].some((p) => !p.endsWith('the meter 0')), `the meter was in the page and out of it: ${[...places].join('; ')}`).toBe(true);
  });
}
