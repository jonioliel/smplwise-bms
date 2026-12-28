import { expect, test, type Page, type Request } from '@playwright/test';
import { ORIGIN, serveApp, spot, stand, still } from './helpers/whole-app';
import { mockFavs } from './home-favorites-2500-mocks';
import { mockHome } from './home-simple-mocks';
import { mockP2 } from './home-v3-p2-mocks';
import { NOW_ISO } from './wiskey-stations-mocks';

// HOME-ONCE-2850 (docs/changes/HOME-ONCE-2850.md): a physical action of the home interface leaves the screen once for each press - a door, a lock, arming, disarming, a
// scene. Every request carries a key of its own, so the server cannot tell the second tap of a double tap from a new press: the screen is what sends it once.
// The whole application on a mocked page; nothing is opened, locked, armed or run anywhere. The page's clock stands still, and an answer waits until the test gives it.
//   npx playwright test -c playwright.unit.config.ts tests/unit-home-once-2850.spec.ts
const SIZES = [
  { id: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { id: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
];
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const act = (name: string) => `sw-home [data-act="${name}"]`;
const key = (k: string) => `${act('codeKey')}[data-k="${k}"]`;
const PIN = [...['4', '8', '1', '5'].map(key)];

/** The physical requests that left the page: what was asked, and under which key. */
type Sent = { what: string; rid: string }[];
function watch(page: Page): Sent {
  const sent: Sent = [];
  page.on('request', (r: Request) => {
    if (r.method() !== 'POST') return;
    const p = new URL(r.url()).pathname.replace(/^.*api\/v1\//, '');
    const m = /^ha\/entities\/(lock\.[^/]+)\/actions$|^alarm\/panels\/[^/]+\/(actions)$|^automations\/scene\/([^/]+)\/apply$|^intercom\/stations\/[^/]+\/(release)$|^home\/schedules\/([^/]+)\/run$/.exec(p);
    if (!m) return;
    const b = (r.postDataJSON() ?? {}) as { action?: string; allowed_action_id?: string; client_request_id?: string };
    sent.push({ what: m[1] ? `${m[1]} ${b.allowed_action_id}` : m[2] ? b.action! : m[3] ? `scene ${m[3]}` : m[5] ? `schedule ${m[5]}` : 'release', rid: b.client_request_id ?? '' });
  });
  return sent;
}
const PHYSICAL = /\/api\/v1\/(ha\/entities\/lock\.[^/]+\/actions|alarm\/panels\/[^/]+\/actions|automations\/scene\/[^/]+\/apply|intercom\/stations\/[^/]+\/release|home\/schedules\/[^/]+\/run)$/;
/** How the server answers a physical request: held until `go`, or an error. */
async function answers(page: Page, how: 'held' | 'lost' | { status: number; body: unknown }) {
  let go = () => undefined as void;
  const gate = new Promise<void>((res) => { go = () => res(); });
  await page.route(PHYSICAL, async (r) => {
    if (how === 'lost') return r.abort('connectionreset');
    if (how === 'held') { await gate; return r.fallback(); }
    return r.fulfill({ status: how.status, contentType: 'application/json', body: JSON.stringify(how.body) });
  });
  return { go };
}

type Case = {
  id: string;
  hash: string;
  /** the presses before the last one; a question's "yes" comes last, after the question stood */
  before?: string[];
  press: string;
  /** the last press answers a question, which has to stand first */
  asks?: boolean;
  want: string;
  mock: (page: Page) => Promise<unknown>;
};
const panel = (page: Page, state: string, code: 'none' | 'pin') => page.route('**/api/v1/alarm/panels', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
  panels: [{ entity_id: 'alarm_control_panel.house', name: 'אזעקת הבית', platform: null, integration: '', integration_note: '', config_entry_id: null, state, available: true, fresh: true, last_changed: null, changed_by: null,
    arm_modes: ['arm_home', 'arm_away', 'arm_night'], features_reported: true, code_format: null, code_arm_required: false, needs_code_arm: false, needs_code_disarm: false, area_name: null, open_sensors: [], bypassed_sensors: [],
    zones: [], unpaired_controls: [], ready: { ready: true, open: [], faults: [] }, can: { arm: true, disarm: true, bypass: false, restore: false }, panel_code_set: false, code: { arm: code, disarm: code, bypass: 'none' } }],
  counts: { panels: 1, zones: 0, open: 0, bypassed: 0, faults: 0 }, channel: 'local', remote: { control: true, disarm: true, codeless: true }, code_mode: 'off', me: { arm_policy: 'no_code', disarm_policy: 'no_code', pin_set: true }, can_configure: false,
}) }));
const home = (state = 'disarmed', code: 'none' | 'pin' = 'none') => async (page: Page) => { await mockHome(page); await panel(page, state, code); };
const sceneIs = (extra: Record<string, unknown>) => async (page: Page) => {
  await mockFavs(page, { editable: ['none'] });
  await page.route('**/api/v1/automations?**', async (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [{ kind: 'scene', id: 'evening', config_id: 'evening', entity_id: 'scene.evening', name: 'ערב', description: '', icon: null,
    source: 'ui', state: 'scene', sentence: '', floors: [], areas: [], targets: [], sensitive: false, sensitive_classes: [], locked_count: 0, unknown_effects: false, mode: null, extras: [], labels: [], category: null, last_run: null, runs_7d: null,
    created_via: 'arx', owner: null, updated_at: null, revision: 'r1', pinned: false, favourite: false, hidden: false, can: { edit: false, code_view: false, toggle: false, run: true, delete: false, copy: false }, read_only: null, warnings: [], ...extra }], total: 1 }) }));
};
const SCENE = `${act('scene')}[data-scene="evening"]`;

const OPEN: Case = { id: 'open a door', hash: '#/home/doors', before: [act('doorAsk')], press: act('doorOpen'), asks: true, want: 'lock.front lock.unlock', mock: home() };
const LOCK: Case = { id: 'lock a door', hash: '#/home/doors', press: act('doorLock'), want: 'lock.back lock.lock', mock: (page) => mockFavs(page, { backDoor: true }) };
const ARM: Case = { id: 'arm', hash: '#/home/security', before: [act('almArm')], press: act('askYes'), asks: true, want: 'arm_away', mock: home() };
const ARM_CODE: Case = { id: 'arm with a code', hash: '#/home/security', before: [act('almArm'), ...PIN], press: act('codeGo'), want: 'arm_away', mock: home('disarmed', 'pin') };
const DISARM: Case = { id: 'disarm', hash: '#/home/security', before: [act('almDisarm')], press: act('askYes'), asks: true, want: 'disarm', mock: home('armed_away') };
const DISARM_CODE: Case = { id: 'disarm with a code', hash: '#/home/security', before: [act('almDisarm'), ...PIN], press: act('codeGo'), want: 'disarm', mock: home('armed_away', 'pin') };
const RUN: Case = { id: 'a scene', hash: '#/home/scenes', press: SCENE, want: 'scene evening', mock: sceneIs({}) };
const RUN_ASKED: Case = { id: 'a scene that asks', hash: '#/home/scenes', before: [SCENE], press: act('askYes'), asks: true, want: 'scene evening', mock: sceneIs({ sensitive: true }) };
const CALL: Case = { id: 'open from the call sheet', hash: '#/home/r/home', before: ['sw-home-call [data-call-door]'], press: 'sw-home-call [data-call-door-yes]', asks: true, want: 'release', mock: (page) => mockHome(page, { ringing: true }) };
const RUN_NOW: Case = { id: 'run a schedule now', hash: '#/home/schedules', press: `${act('p2SchRun')}[data-id="s1"]`, want: 'schedule s1', mock: (page) => mockP2(page) };
const CASES = [OPEN, LOCK, ARM, ARM_CODE, DISARM, DISARM_CODE, RUN, RUN_ASKED, RUN_NOW, CALL];

/** One request left; the line is for the table of the document. */
function once(c: Case, when: string, sent: Sent) {
  const said = `${c.id} | ${when} | ${sent.length} requests, ${new Set(sent.map((x) => x.rid)).size} keys`;
  console.log(said);
  expect(sent.map((x) => x.what), said).toEqual([c.want]);
}

for (const s of SIZES) {
  test.describe(s.id, () => {
    test.use(s.use);
    // both sizes are set here, so the tablet and phone projects of playwright.config.ts would only repeat them; the cases after these run in every project
    test.beforeEach(() => test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own two sizes'));
    const at = (page: Page, p: { x: number; y: number }) => (s.id === 'desktop' ? page.mouse.click(p.x, p.y) : page.touchscreen.tap(p.x, p.y));
    const start = async (page: Page, c: Case, how?: Parameters<typeof answers>[1]) => {
      await serveApp(page, NOW_ISO);
      await c.mock(page);
      const gate = how ? await answers(page, how) : null;
      const sent = watch(page);
      await page.goto(`${ORIGIN}/${c.hash}`);
      await expect(page.locator(c.before?.[0] ?? c.press).first()).toBeVisible({ timeout: 45_000 });
      await still(page);
      return { sent, go: () => gate?.go() };
    };
    /** Everything up to the last press. False when the screen does not offer the way (its first key does nothing now). */
    const reach = async (page: Page, c: Case) => {
      for (const b of c.before ?? []) {
        if (!(await page.locator(b).first().isVisible())) return false;
        await at(page, await spot(page, b));
        await page.clock.runFor(30);
      }
      if (c.asks) await stand(page);
      return page.locator(c.press).first().isVisible();
    };
    const whole = async (page: Page, c: Case) => { if (await reach(page, c)) await at(page, await spot(page, c.press)); await page.clock.runFor(30); };

    for (const c of CASES) {
      test(`${c.id}: two quick taps in one place send it once`, async ({ page }) => {
        const { sent, go } = await start(page, c, 'held');
        await reach(page, c);
        const p = await spot(page, c.press);
        await at(page, p);
        await page.clock.runFor(120);
        await at(page, p);
        await page.clock.runFor(200);
        await expect.poll(() => sent.length).toBeGreaterThan(0);
        go();
        once(c, 'two quick taps', sent);
      });

      test(`${c.id}: pressed again while the first is on its way, it is still sent once`, async ({ page }) => {
        const { sent, go } = await start(page, c, 'held');
        await whole(page, c);
        await expect.poll(() => sent.length).toBe(1);
        await page.clock.runFor(2_000);
        await whole(page, c);
        go();
        once(c, 'on its way', sent);
      });
    }

    for (const c of [LOCK, RUN, RUN_NOW])
      test(`${c.id}: the answer came between the two taps, and it is still sent once`, async ({ page }) => {
        const { sent } = await start(page, c);
        const p = await spot(page, c.press);
        const answered = page.waitForResponse((r) => PHYSICAL.test(new URL(r.url()).pathname));
        await at(page, p);
        await answered;
        await page.clock.runFor(180);
        await at(page, p);
        await page.clock.runFor(200);
        once(c, 'answered between', sent);
        await stand(page); // a new press, after the settle time
        await at(page, p);
        await expect.poll(() => sent.length, 'a new press is sent').toBe(2);
      });
  });
}

// ---- after a failure the next press is sent, and an answer that does not say what happened is told as such
const REFUSED = { status: 409, body: { code: 'entity_unavailable', user_message: 'ההתקן אינו זמין.', retryable: false, correlation_id: 'mock', details: {} } };
const UNKNOWN = { status: 504, body: { code: 'action_outcome_unknown', user_message: 'לא ידוע אם הפקודה בוצעה.', retryable: false, correlation_id: 'mock', details: { outcome: 'unknown' } } };
const click = async (page: Page, c: Case) => {
  for (const b of c.before ?? []) { await page.locator(b).first().click(); }
  if (c.asks) await stand(page);
  await page.locator(c.press).first().click();
};
const NEXT_ARM: Case = { ...ARM, id: 'arm after a leaving scene', hash: '#/home/scenes', before: ['sw-home [data-act="scene"][data-scene="leave"]'], press: 'sw-home [data-scene-next="arm"] [data-act="scNextYes"]', mock: (page) => mockFavs(page, { armCode: 'none' }) };
for (const c of [OPEN, LOCK, ARM, ARM_CODE, DISARM, DISARM_CODE, RUN, RUN_ASKED, RUN_NOW])
  for (const [name, how] of [['refused', REFUSED], ['not known', UNKNOWN], ['lost', 'lost']] as const)
    test(`${c.id}, the answer is ${name}: it says so, and the next press is sent`, async ({ page }) => {
      await serveApp(page, NOW_ISO);
      await c.mock(page);
      await answers(page, how);
      const sent = watch(page);
      await page.goto(`${ORIGIN}/${c.hash}`);
      await expect(page.locator(c.before?.[0] ?? c.press).first()).toBeVisible({ timeout: 45_000 });
      await still(page);
      await click(page, c);
      const said = page.locator('sw-home .toast2');
      await expect(said).toBeVisible();
      console.log(`${c.id} | ${name} | ${(await said.getAttribute('data-tone')) ?? '-'} | ${await said.innerText()}`);
      if (name !== 'refused') await expect.soft(said).toContainText('לא ידוע');
      expect.soft(await said.innerText()).not.toMatch(/נשלחה פקודת|ננעלה|מנוטרלת|נדרכת|הבקשה להפעלת|הופעל עכשיו/);
      if (!c.asks && !c.before) await stand(page); // one tap runs it: the settle time of a double tap
      await click(page, c);
      await expect.poll(() => sent.map((x) => x.what)).toEqual([c.want, c.want]);
    });

for (const [name, how] of [['not known', UNKNOWN], ['lost', 'lost']] as const)
  test(`arm after a leaving scene, the answer is ${name}: it says so`, async ({ page }) => {
    await serveApp(page, NOW_ISO);
    await NEXT_ARM.mock(page);
    await page.route('**/api/v1/alarm/panels/*/actions', (r) => (how === 'lost' ? r.abort('connectionreset') : r.fulfill({ status: how.status, contentType: 'application/json', body: JSON.stringify(how.body) })));
    await page.goto(`${ORIGIN}/${NEXT_ARM.hash}`);
    await expect(page.locator(NEXT_ARM.before![0]!).first()).toBeVisible({ timeout: 45_000 });
    await still(page);
    await page.locator(NEXT_ARM.before![0]!).first().click();
    await expect(page.locator(NEXT_ARM.press)).toBeVisible();
    await click(page, { ...NEXT_ARM, before: [] });
    await expect(page.locator('sw-home .toast2')).toContainText('לא ידוע');
  });

// ---- an answer that never comes holds nothing for ever, and another action is never held
const begin = async (page: Page, c: Case) => {
  await serveApp(page, NOW_ISO);
  await c.mock(page);
  const { go } = await answers(page, 'held');
  const sent = watch(page);
  await page.goto(`${ORIGIN}/${c.hash}`);
  await expect(page.locator(c.before?.[0] ?? c.press).first()).toBeVisible({ timeout: 45_000 });
  await still(page);
  await click(page, c);
  await expect.poll(() => sent.map((x) => x.what)).toEqual([c.want]);
  return { sent, go };
};
for (const [c, ms] of [[OPEN, 20_000], [LOCK, 20_000], [ARM, 20_000], [DISARM, 5_000], [DISARM_CODE, 5_000], [RUN, 20_000], [RUN_NOW, 20_000]] as const)
  test(`${c.id}, no answer for ${ms / 1000} seconds: it says that it is not known, and the next press is sent`, async ({ page }) => {
    const { sent, go } = await begin(page, c);
    await page.clock.runFor(ms);
    await expect(page.locator('sw-home .toast2')).toContainText('לא ידוע');
    await click(page, c);
    await expect.poll(() => sent.map((x) => x.what)).toEqual([c.want, c.want]);
    go();
  });

test('disarm is sent while arming is still on its way', async ({ page }) => {
  const { sent, go } = await begin(page, ARM);
  await panel(page, 'armed_away', 'none');
  await page.clock.runFor(16_000); // the panels are read again on their own beat
  await click(page, DISARM);
  await expect.poll(() => sent.map((x) => x.what)).toEqual(['arm_away', 'disarm']);
  go();
});

test('pressed again on its way, disarming says that the request was sent and asks nothing', async ({ page }) => {
  await begin(page, DISARM);
  await page.locator(act('almDisarm')).first().click();
  await expect(page.locator('sw-home .toast2')).toHaveText('בקשת הנטרול נשלחה. ממתינים לאישור הלוח…');
  await expect(page.locator(act('askYes'))).toHaveCount(0);
});
for (const c of [LOCK, RUN])
  test(`${c.id}: the button says that it waits, and stops when the answer came`, async ({ page }) => {
    const { go } = await begin(page, c);
    const b = page.locator(c.press).first();
    await expect(b).toHaveAttribute('aria-disabled', 'true');
    go();
    await expect.poll(async () => { await page.clock.runFor(200); return b.getAttribute('aria-disabled'); }).toBeNull();
  });

test('a scene pressed again right after it ran: the server says that it ran just now, and the line is not red', async ({ page }) => {
  await serveApp(page, NOW_ISO);
  await RUN.mock(page);
  await answers(page, { status: 429, body: { code: 'run_too_soon', user_message: 'הפריט הורץ ממש עכשיו; נסו שוב בעוד כמה שניות.', retryable: true, correlation_id: 'mock', details: {} } });
  await page.goto(`${ORIGIN}/${RUN.hash}`);
  await page.locator(RUN.press).first().click({ timeout: 45_000 });
  const said = page.locator('sw-home .toast2');
  await expect(said).toContainText('הורץ ממש עכשיו');
  await expect(said).not.toHaveAttribute('data-tone', 'err');
});

test('while the person confirms who they are, the time for an answer does not run', async ({ page }) => {
  await serveApp(page, NOW_ISO);
  await DISARM.mock(page);
  await answers(page, { status: 403, body: { code: 'step_up_required', user_message: 'נדרש אימות נוסף.', retryable: false, correlation_id: 'mock', details: { action: 'alarm.disarm', methods: ['totp'], minutes: 5, verify_path: 'auth/step-up/verify' } } });
  await page.goto(`${ORIGIN}/${DISARM.hash}`);
  await expect(page.locator(DISARM.before![0]!).first()).toBeVisible({ timeout: 45_000 });
  await still(page);
  await click(page, DISARM);
  await expect(page.locator('sw-step-up-dialog')).toBeAttached();
  await page.clock.runFor(12_000);
  await expect(page.locator('sw-home .toast2')).toHaveCount(0);
});
