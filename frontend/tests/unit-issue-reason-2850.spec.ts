import { test, expect, type Locator, type Page } from '@playwright/test';
import { SIZES, mount, openForms, place, type Sent } from './helpers/form-page';
import { bills } from './helpers/issue-dialog';

// ISSUE-DIALOG-EN-2850: a bill with an unusual reading is not issued without a reason. On a low phone the field is under the edge of the dialog, so
// "issue anyway" can be pressed: it issues nothing, and the field is marked, brought into view and gets the focus. components/first-fault.ts does it
// (REQUIRED-FIELD-SEEN-2830), as over every form.
//   npx playwright test -c playwright.unit.config.ts tests/unit-issue-reason-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });

const no = { status: 409, body: { code: 'refused_here', user_message: 'הערך לא התקבל', retryable: false, correlation_id: 'c', details: {} } };
const MEDIA = [
  ['electricity', 'elec-bill-page', 'energy', 'kwh', { billId: 'b1' }],
  ['water', 'water-bills-page', 'infra/water', 'm3', { segments: ['b1'] }],
] as const;

const focused = (field: Locator) => field.evaluate((el) => {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at === el;
});
const still = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));

for (const [size, viewport] of SIZES) {
  for (const [name, tag, at, unit, props] of MEDIA) {
    test(`${size}, ${name}: nothing is issued without a reason, and the press goes to the field`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const issued: Sent[] = [];
      const answer = bills(at, unit, no);
      await openForms(page, ["import '../components/first-fault';", "import '../screens/water/page-bills';", "import '../electricity/elec-bill-page';"], (s) => {
        if (s.method !== 'GET') issued.push(s);
        return answer(s);
      });
      await mount(page, tag, props);
      await page.locator(`${tag} [data-act="issue"]`).click();
      const dlg = page.locator(`${tag} [data-dialog="issue"]`);
      const field = dlg.locator('[data-issue-reason]');
      const message = dlg.locator('[data-issue-reason-error]');
      const go = dlg.locator('[data-confirm]');
      await expect(field).toBeAttached();
      await still(page);
      await expect(field).toHaveAttribute('aria-invalid', 'false'); // nothing is marked before a press
      await expect(message).toHaveCount(0);

      for (const [what, text] of [['empty', ''], ['only spaces', '   ']] as const) {
        await field.fill(text);
        // from the top of the dialog, and from another place in it
        await field.evaluate((el: HTMLElement) => {
          el.blur();
          for (let n: Node | null = el; n; n = (n instanceof Element && n.assignedSlot) || n.parentNode || (n as ShadowRoot).host || null) if (n instanceof Element) n.scrollTop = 0;
        });
        await expect(go).toBeInViewport({ ratio: 1 });
        await go.click();
        await expect.poll(() => focused(field), { message: `${what}: the field has the focus`, timeout: 5000 }).toBe(true);
        await expect(field).toHaveAttribute('aria-invalid', 'true');
        for (const part of [field, message]) {
          await expect.poll(async () => { const { shown, under } = await place(part); return { shown, under }; }, { message: `${what}: whole and with nothing over it`, timeout: 5000 }).toEqual({ shown: 1, under: false });
        }
        await go.dblclick();
        await expect(go).toBeInViewport({ ratio: 1 });
        expect(issued, `${what}: nothing was sent`).toEqual([]);
      }

      await field.fill('נבדק מול המונה');
      await expect(message).toHaveCount(0);
      await expect(field).toHaveAttribute('aria-invalid', 'false');
      await go.click();
      await expect.poll(() => issued.map((s) => s.path)).toEqual([`${at}/bills/b1/issue`]);
      expect(Object.values(issued[0].body ?? {})).toContain('נבדק מול המונה');
    });
  }
}
