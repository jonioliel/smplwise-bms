import { test, expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { SIZES, mount, openForms, place, waterForms, type Answer, type Sent } from './helpers/form-page';

// REQUIRED-FIELD-SEEN-2830: a form that is not saved because of a field goes to the first field that is marked, and gives it the focus. No form
// does it: components/first-fault.ts stands over all of them. Three long forms, each marks its fields in another way (a class, aria-invalid in
// a shared field, the shared field of a customer), from the end that is far from the field.
//   npx playwright test -c playwright.unit.config.ts tests/unit-required-field-seen-2830.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });

const OPTIONS = {
  places: [{ kind: 'site', id: 's1', name: 'האתר', parent_id: null }], elevators: [], generators: [], placeless: true, vendors: [{ id: 'v1', name: 'ספק', state: 'ok', expired: [], expiring: [] }],
  departments: [{ id: 'd1', name: 'אחזקה' }], people: [{ id: 'p1', name: 'דנה' }], categories: [], doc_types: [], tickets_on: true,
  defaults: { lead_days: { certificate: 30, preventive: 7, round: 1, vendor_document: 30 }, tag_base_url: '' },
};
const refused = (fields: string[]): Answer => ({ status: 422, body: { code: 'validation_failed', user_message: 'הערך לא התקבל', retryable: false, correlation_id: 'c', details: { fields } } });
const api = (refusal: Answer) => (s: Sent): Answer | undefined => (s.path === 'maintenance/options' ? { body: OPTIONS } : waterForms(refusal)(s));

const open = (page: Page, refusal: Answer = { body: {} }) => openForms(page, [
  "import '../components/first-fault';",
  "import '../screens/water/page-accounts';",
  "import '../screens/water/page-customers';",
  "import '../maintenance/task-form';",
], api(refusal));

/** Every part that scrolls the element goes to its start or its end. */
const scrollTo = (el: Locator, end: boolean) => el.evaluate((e, last) => {
  for (let n: Node | null = e; n; n = (n instanceof Element && n.assignedSlot) || n.parentNode || (n as ShadowRoot).host || null) if (n instanceof Element) n.scrollTop = last ? n.scrollHeight : 0;
}, end);
const focused = (field: Locator) => field.evaluate((el) => {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at === el;
});
const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));

/** Where the field is once the page stands still. */
async function goes(name: string, save: Locator, field: Locator, message: Locator): Promise<void> {
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect.poll(() => focused(field), { message: `${name}: the field has the focus`, timeout: 5000 }).toBe(true);
  for (const what of [field, message]) {
    await expect.poll(async () => { const { shown, under } = await place(what); return { shown, under }; }, { message: `${name}: whole and with nothing over it`, timeout: 5000 }).toEqual({ shown: 1, under: false });
  }
}

const account = async (page: Page) => {
  await mount(page, 'water-accounts-page', { segments: ['B', 'edit'] });
  const form = page.locator('water-accounts-page [data-account-form]');
  await expect(form.locator('[data-term]')).toHaveCount(4);
  await settled(page);
  return form;
};
const customer = async (page: Page) => {
  await mount(page, 'water-customers-page', { segments: ['c1'] });
  const form = page.locator('water-customers-page [data-customer-card]');
  await expect(form.locator('[data-customer-accounts] a')).toHaveCount(6);
  await settled(page);
  return form;
};
const round = async (page: Page) => {
  await mount(page, 'maint-task-form', { kind: 'round', ticketsOn: true });
  const form = page.locator('maint-task-form');
  await expect(form.locator('[data-maint-form="round"]')).toBeVisible();
  for (let i = 0; i < 4; i++) await form.locator('[data-maint-add-item]').click();
  await settled(page);
  return form;
};

for (const [size, viewport] of SIZES) {
  test.describe(size, () => {
    test.use({ viewport });

    test('a water account without a name, from its end', async ({ page }) => {
      await open(page);
      const form = await account(page);
      const field = form.locator('#wa-name');
      await field.fill('');
      await scrollTo(field, true);
      await goes('account name', form.locator('[data-save]'), field, form.locator('[data-field-error="name"]'));
    });

    test('a water account without a first day, from its start', async ({ page }) => {
      await open(page);
      const form = await account(page);
      const field = form.locator('#wa-first_period_start');
      await field.fill('');
      await scrollTo(field, false);
      await goes('account first day', form.locator('[data-save]'), field, form.locator('[data-field-error="first_period_start"]'));
    });

    test('a water account without a customer: the message is all that is marked', async ({ page }) => {
      await open(page);
      const form = await account(page);
      const field = form.locator('#wa-customer_id');
      await field.selectOption('');
      await scrollTo(field, true);
      await goes('account customer', form.locator('[data-save]'), field, form.locator('[data-field-error="customer_id"]'));
    });

    test('a round of the maintenance without a name, from its end', async ({ page }) => {
      await open(page);
      const form = await round(page);
      const field = form.locator('[data-maint-field="title"]');
      await scrollTo(field, true);
      await goes('round title', form.locator('[data-maint-save]'), field, form.locator('#e-title'));
    });

    test('a customer without a name, from its end', async ({ page }) => {
      await open(page);
      const form = await customer(page);
      const field = form.locator('#wc-name');
      await field.fill('');
      await scrollTo(field, true);
      await goes('customer name', form.locator('[data-save]'), field, form.locator('[data-field-error="name"]'));
    });

    test('a field that the server names', async ({ page }) => {
      await open(page, refused(['address']));
      const form = await customer(page);
      const field = form.locator('#wc-address');
      await scrollTo(field, true);
      await goes('customer address', form.locator('[data-save]'), field, form.locator('[data-field-error="address"]'));
    });
  });
}

test.describe('what stays as it was', () => {
  test.use({ viewport: SIZES[1][1] });

  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`the way to the field: motion ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await open(page);
      const form = await account(page);
      const field = form.locator('#wa-name');
      await field.fill('');
      await scrollTo(field, true);
      const tops = await form.evaluate((sheet) => new Promise<number[]>((done) => {
        const input = sheet.querySelector('#wa-name') as HTMLElement;
        const top = () => Math.round(input.getBoundingClientRect().top);
        const seen = [top()];
        let still = 0;
        // every frame of the way, until the field has the focus, is on the screen and stands still: a slow computer has more time, not a cut way
        const step = () => {
          const now = top();
          still = seen.at(-1) === now ? still + 1 : 0;
          if (!still) seen.push(now);
          if (input.matches(':focus') && now >= 0 && now < innerHeight && still >= 10) done(seen);
          else requestAnimationFrame(step);
        };
        (sheet.querySelector('[data-save]')?.shadowRoot?.querySelector('button') as HTMLElement).click();
        requestAnimationFrame(step);
      }));
      console.log(`[motion] ${reducedMotion} ${JSON.stringify(tops)}`);
      expect(await focused(field)).toBe(true);
      // at once: one step for the message that joins the field and one for the way to it
      if (reducedMotion === 'reduce') expect(tops.length).toBeLessThanOrEqual(3);
      else expect(tops.length).toBeGreaterThan(3);
    });
  }

  test('a field that is in view does not move', async ({ page }) => {
    await open(page);
    const form = await customer(page);
    const name = form.locator('#wc-name');
    await name.fill('');
    await scrollTo(name, false);
    const before = await name.evaluate((el) => el.getBoundingClientRect().top);
    await form.locator('[data-save]').click();
    await expect.poll(() => focused(name)).toBe(true);
    expect(Math.abs((await name.evaluate((el) => el.getBoundingClientRect().top)) - before)).toBeLessThan(2);
  });

  test('whoever went on to another field before the server answered stays there', async ({ page }) => {
    await open(page, refused(['address']));
    let answer: () => void = () => undefined;
    const held = new Promise<void>((r) => (answer = r));
    await page.route('**/infra/water/customers/c1', async (route) => {
      if (route.request().method() === 'PATCH') await held;
      await route.fallback();
    });
    const form = await customer(page);
    await form.locator('[data-save]').click();
    await form.locator('#wc-phone').click();
    answer();
    await expect(form.locator('[data-field-error="address"]')).toHaveCount(1);
    await page.waitForTimeout(1500);
    expect(await focused(form.locator('#wc-phone'))).toBe(true);
  });

  test('a value that was wrong before, in another card, is not what the key is about; one that came with the press is', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      document.body.innerHTML = '<div class="card"><input id="far" aria-invalid="true"></div><div style="height:2000px"></div><div class="card"><input id="near"><button class="btn primary" id="save">x</button></div>';
    });
    await page.locator('#save').click();
    await page.waitForTimeout(700);
    expect(await focused(page.locator('#far'))).toBe(false);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(500);
    await page.evaluate(() => {
      document.getElementById('far')?.setAttribute('aria-invalid', 'false');
      document.getElementById('save')?.addEventListener('click', () => document.getElementById('far')?.setAttribute('aria-invalid', 'true'));
    });
    for (let i = 0; i < 2; i++) { // the second press finds the mark of the first
      await page.locator('#save').click();
      await expect.poll(() => focused(page.locator('#far'))).toBe(true);
      await expect(page.locator('#far')).toBeInViewport({ ratio: 1 });
    }
  });

  // a message that is not of a field stands beside the key: an action that was refused, a server that did not answer
  for (const [name, card] of [
    ['a card with a field and another action', '<input id="other"><button class="btn" id="restart">y</button><button class="btn primary" id="save">x</button>'],
    ['a card with actions alone', '<button class="btn" id="restart">y</button><button class="btn primary" id="save">x</button>'],
  ] as const) {
    for (const message of ['<p class="msg err" role="alert">z</p>', '<p class="msg" role="alert">z</p>', '<span class="ferr" role="alert">z</span>']) {
      test(`${name}: ${message} is of the whole form, and the focus stays on the key`, async ({ page }) => {
        await open(page);
        await page.evaluate(([html, said]) => {
          document.body.innerHTML = `<div class="card">${html}</div>`;
          document.getElementById('save')?.addEventListener('click', () => document.querySelector('.card')?.insertAdjacentHTML('beforeend', said));
        }, [card, message] as const);
        await page.locator('#save').click();
        await page.waitForTimeout(700);
        expect(await focused(page.locator('#save'))).toBe(true);
      });
    }
  }

  for (const [name, card] of [
    ['a message in the box of a field', '<div class="fld"><input id="field"><!--said--></div>'],
    ['a message in a label', '<label><input id="field"><!--said--></label>'],
    ['a field of buttons that is named', '<div class="fld" data-named><button class="btn" id="field">y</button><!--said--></div>'],
  ] as const) {
    test(`${name} is of that field`, async ({ page }) => {
      await open(page);
      await page.evaluate((html) => {
        document.body.innerHTML = `<div class="card"><input id="other">${html}<button class="btn primary" id="save">x</button></div>`;
        document.getElementById('save')?.addEventListener('click', () => {
          const box = document.getElementById('field')?.parentElement as HTMLElement;
          box.insertAdjacentHTML('beforeend', `<div class="msg" role="alert" ${'named' in box.dataset ? 'data-field-error="k"' : ''}>z</div>`);
        });
      }, card);
      await page.locator('#save').click();
      await expect.poll(() => focused(page.locator('#field'))).toBe(true);
    });
  }

  // what a card says about itself stands there before the press, and the save may well succeed
  for (const note of ['<div class="pad ferr">z</div>', '<div class="ferr" role="alert">z</div>', '<p class="msg" role="alert">z</p>']) {
    test(`${note} stood in the card before the press: the focus stays on the key`, async ({ page }) => {
      await open(page);
      await page.evaluate((said) => {
        document.body.innerHTML = `<div class="card">${said}<div class="fld"><input id="other"></div><button class="btn primary" id="save">x</button></div>`;
      }, note);
      await page.locator('#save').click();
      await page.waitForTimeout(700);
      expect(await focused(page.locator('#save'))).toBe(true);
    });
  }

  test('a field that the key of one card marked does not draw the key of another', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      document.body.innerHTML = '<div class="fld"><input id="field"></div><button class="btn primary" id="one">x</button><div class="card"><button class="btn primary" id="two">y</button></div>';
      document.getElementById('one')?.addEventListener('click', () => document.getElementById('field')?.setAttribute('aria-invalid', 'true'));
    });
    await page.locator('#one').click();
    await expect.poll(() => focused(page.locator('#field'))).toBe(true);
    // the same key again: its field is still wrong
    await page.locator('#one').click();
    await expect.poll(() => focused(page.locator('#field'))).toBe(true);
    await page.locator('#two').click();
    await page.waitForTimeout(700);
    expect(await focused(page.locator('#two'))).toBe(true);
  });

  test('the application loads it once, for every form', () => {
    expect(readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')).toMatch(/^import '\.\/components\/first-fault';/m);
  });
});
