import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMulti } from './multi-nvr-mock';
import { settlePage } from './pixel-settle';

// SMALL-FIXES-2631 item 1 (DOOR-RESULT-2630 known limit) against a MOCKED backend - nothing physical exists here: an invented device-test
// plan with four WisKey door steps (lock.unlock through the door path) and one step that is never run. It pins, in the automation /
// schedule device test (<kav-device-test>):
//   - `completed` and `accepted` (the tile's 202 record carries the release route's `release`): the check mark, the success colour;
//   - `received` (the station's acknowledgement absent - AKUVOX-UNLOCK-2621 review H1): the door icon in the plain grey ring, the step's
//     state `sent`, NOT the success colour, the shared line "פתיחה נשלחה · הפקודה התקבלה";
//   - an unknown outcome (504 `door_outcome_unknown`): amber with the door's own "check on site" line, never done; ONE request per press.
// Evidence screenshots (SW_SHOTS=1): docs/design/evidence/SMALL-FIXES-2631/.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-small-fixes-2631.spec.ts --project=desktop --project=mobile

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE = path.resolve(HERE, '..', '..', 'docs', 'design', 'evidence', 'SMALL-FIXES-2631');

async function shot(page: Page, info: TestInfo, name: string) {
  if (!process.env.SW_SHOTS) return;
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${info.project.name}.png`) });
}

const FACTS = { station_acknowledged: true, relay_state_before: 0, relay_state_after: 0, relay_returned_to_initial_state: true };
const RELEASE: Record<string, unknown> = {
  'lock.gate': { accepted: true, outcome: 'completed', verification: FACTS },
  'lock.lobby': { accepted: true },
  'lock.yard': { accepted: true, outcome: 'accepted', verification: { ...FACTS, station_acknowledged: null } },
};
const STEPS = [
  ['actions.0', 'פתיחת שער ראשי', 'lock.gate'],
  ['actions.1', 'פתיחת דלת לובי', 'lock.lobby'],
  ['actions.2', 'פתיחת שער חצר', 'lock.yard'],
  ['actions.3', 'פתיחת דלת חניון', 'lock.parking'],
  ['actions.4', 'פתיחת דלת מחסן', 'lock.store'],
] as const;

async function mountDeviceTest(page: Page): Promise<{ posts: string[] }> {
  const st = { posts: [] as string[] };
  await installMulti(page); // a signed-in administrator (the shell opens the automations screen, whose chunk brings the element)
  await page.route('**/api/v1/**', async (route: Route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (b: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (p === 'automations-ext/automation/a1/device-test') {
      return json({ end: 'ask', triggers: [], snapshot: [], steps: STEPS.map(([path, sentence, entity]) => (
        { path, sentence, action: 'lock.unlock', data: {}, entity_ids: [entity], sensitive: true, now: [{ entity_id: entity, state: 'locked' }] })) });
    }
    const act = /^ha\/entities\/([^/]+)\/actions$/.exec(p);
    if (act && req.method() === 'POST') {
      const entity = decodeURIComponent(act[1]);
      st.posts.push(entity);
      if (entity === 'lock.parking') {
        return json({ code: 'door_outcome_unknown', user_message: 'לא ידוע אם הפקודה בוצעה.', retryable: false, correlation_id: '', details: { outcome: 'unknown' } }, 504);
      }
      // the door tile's 202 (routers/access_control_door.py open_from_tile): confirmed through the door path, with the release route's `release`
      return json({ id: `r-${entity}`, entity_id: entity, action_id: 'lock.unlock', status: 'confirmed', error: null, requested_at: '2026-12-11T10:00:00Z',
        confirmed_at: '2026-12-11T10:00:01Z', confirmation: 'none', via: 'trusted_door', note: 'נשלח. זה אינו אישור שהדלת נפתחה בפועל.', release: RELEASE[entity] }, 202);
    }
    return route.fallback();
  });
  await page.goto('about:blank');
  await page.goto('/?design=a#/devices/automations');
  await page.waitForFunction(() => !!customElements.get('kav-device-test') && !!customElements.get('automation-builder'), null, { timeout: 30_000 });
  await page.evaluate(async () => {
    document.body.innerHTML = '';
    // the dialog body is light DOM styled by the editor's shadow root (automation-editor-base.ts `static styles` holds extDialogStyles):
    // mount it in a shadow root that adopts the editor's own finalized styles, so the computed colours are the product's
    const editor = customElements.get('automation-builder') as unknown as { elementStyles: { styleSheet?: CSSStyleSheet }[] };
    const host = document.createElement('div');
    host.style.cssText = 'display:block;max-width:640px;margin:24px auto;padding:0 16px;';
    // the editor's host always carries the glass style (automation-editor-base.ts applyDevicesPrefs(..., style: 'glass')), default palette
    host.setAttribute('data-devices-style', 'glass');
    host.setAttribute('data-devices-theme', 'default');
    host.setAttribute('data-devices-scheme', 'light');
    const root = host.attachShadow({ mode: 'open' });
    root.adoptedStyleSheets = editor.elementStyles.map((s) => s.styleSheet).filter((s): s is CSSStyleSheet => !!s);
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:grid;gap:8px;';
    const el = document.createElement('kav-device-test') as unknown as HTMLElement & { itemId: string; mode: string; flags: unknown };
    el.itemId = 'a1';
    el.mode = 'dev';
    el.flags = { device_test_end: 'ask' };
    wrap.append(el);
    root.append(wrap);
    document.body.append(host);
  });
  return st;
}

const step = (page: Page, p: string) => page.locator(`kav-device-test [data-kav-step="${p}"]`);

async function run(page: Page, p: string) {
  await step(page, p).locator('button').click();
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click(); // a door is a sensitive step: its own confirmation, every press
}

/** The computed background of a step's number ring. */
const ringBg = (page: Page, p: string) => step(page, p).locator('.sn').evaluate((el) => getComputedStyle(el).backgroundColor);

test.describe('automation device test: a door step is marked by the shared door level', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'tablet', 'desktop and phone');
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
  });

  test('completed / accepted get the check; received is neutral (door icon, no success colour); unknown is amber, never done', async ({ page }, info) => {
    const st = await mountDeviceTest(page);
    await expect(step(page, 'actions.0')).toBeVisible({ timeout: 30_000 });
    const idleBg = await ringBg(page, 'actions.4'); // never run: the plain ring

    await run(page, 'actions.0');
    await expect(step(page, 'actions.0')).toHaveAttribute('data-kav-step-state', 'done', { timeout: 15_000 });
    await expect(step(page, 'actions.0')).toContainText('פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה');
    const okBg = await ringBg(page, 'actions.0');
    expect(okBg).not.toBe(idleBg); // the success colour

    await run(page, 'actions.1');
    await expect(step(page, 'actions.1')).toHaveAttribute('data-kav-step-state', 'done', { timeout: 15_000 });
    await expect(step(page, 'actions.1').locator('.s')).toHaveText('פתיחה נשלחה · הפקודה התקבלה בעמדה');

    await run(page, 'actions.2');
    const received = step(page, 'actions.2');
    await expect(received).toHaveAttribute('data-kav-step-state', 'sent', { timeout: 15_000 });
    await expect(received.locator('.s')).toHaveText('פתיחה נשלחה · הפקודה התקבלה');
    expect(await ringBg(page, 'actions.2')).toBe(idleBg); // neutral: never the success colour
    expect(await ringBg(page, 'actions.2')).not.toBe(okBg);
    // the ring shows the door, not the check (the check's path is the only one with "m5 12 5 5 9-10")
    await expect(received.locator('.sn svg')).toHaveCount(1);
    expect(await received.locator('.sn').innerHTML()).not.toContain('m5 12 5 5 9-10');
    expect(await step(page, 'actions.0').locator('.sn').innerHTML()).toContain('m5 12 5 5 9-10');

    await run(page, 'actions.3');
    const unknown = step(page, 'actions.3');
    await expect(unknown).toHaveAttribute('data-kav-step-state', 'unknown', { timeout: 15_000 });
    await expect(unknown.locator('.s')).toHaveText('לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת');
    expect(await unknown.locator('.sn').innerHTML()).not.toContain('m5 12 5 5 9-10');

    expect(st.posts).toEqual(['lock.gate', 'lock.lobby', 'lock.yard', 'lock.parking']); // one request per press, nothing repeated
    await expect(step(page, 'actions.4')).toHaveAttribute('data-kav-step-state', 'idle');
    await shot(page, info, 'device-test-door-levels');
  });
});
