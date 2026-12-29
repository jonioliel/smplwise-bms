import { expect, test, type Page } from '@playwright/test';
import { mount, openForms } from './helpers/form-page';
import { THREE_SIZES, inOneProject } from './helpers/three-sizes';

// REVIEW-FIXES-UI-2850: two devices of the multimedia that are saved one after the other each keep their own lists as chosen, and off, until their own answer.
//   npx playwright test -c playwright.unit.config.ts tests/unit-media-save-two-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const device = (key: string, kind: string) => ({
  key, name: key, kind, kind_source: 'auto', approved: true, public: false, profile: 'generic', profile_source: 'manual', confidence: 'exact', anchor_entity_id: `media_player.${key}`, floor_name: 'f1', area_name: 'a1', area_id: 'a1',
  audio_link_key: null, audio_default: 'screen', volume_max: null, model_keys: [], also_turns_on: [], endpoints: [],
});

for (const size of THREE_SIZES)
  test.describe(size.id, () => {
    test.use(size.use);
    inOneProject();

    for (const [tag, kind, field, to] of [ // a screen whose kind is changed leaves the list of the screens, so there it is the profile
      ['system-multimedia', 'screen', 'profile', 'lg_webos'], ['system-multimedia-players', 'speaker', 'kind', 'player'],
    ] as const)
      test(`${tag}: the answer to one device leaves the other alone`, async ({ page }) => {
        const reads: Record<string, unknown> = {
          'multimedia/admin/devices': { devices: [device('one', kind), device('two', kind)], suggestions: [] }, 'multimedia/status': { enabled: true, bridge: null }, 'multimedia/remote-default': { sections: [], more: [] },
          settings: { settings: {} }, 'devices/tree': { floors: [{ floor_id: 'f1', name: 'f1', areas: [{ area_id: 'a1', name: 'a1' }] }] },
        };
        await openForms(page, [`import '../screens/${tag}';`], (s) => (s.method === 'GET' && s.path in reads ? { body: reads[s.path] } : undefined));
        const answer = await holdSaves(page, (key) => ({ ...device(key, kind), [field]: to }));
        await mount(page, tag, {});
        await page.evaluate((t) => { (document.querySelector(t) as unknown as { editing: Set<string> }).editing = new Set(['one', 'two']); }, tag);
        const list = (key: string) => page.locator(`[data-mm-form="${key}"] [data-mm-${field}]`);
        const saving = async (key: string, when: string) => {
          await expect.soft(list(key), `${key}, ${when}`).toHaveValue(to, { timeout: 1000 });
          await expect.soft(list(key), `${key}, ${when}`).toBeDisabled({ timeout: 1000 });
        };
        await list('one').selectOption(to);
        await answer.asked('one');
        await list('two').selectOption(to);
        await answer.asked('two');
        await saving('one', 'both are being saved');
        await saving('two', 'both are being saved');
        answer.give('one');
        await expect(list('one')).toBeEnabled();
        await expect(list('one')).toHaveValue(to);
        await page.waitForTimeout(150); // whatever the answer of the first one still draws
        await saving('two', 'the first one was answered');
        answer.give('two');
        await expect(list('two')).toBeEnabled();
        await expect(list('two')).toHaveValue(to);
      });
  });

/** Every save of a device waits until it is let go by its key. */
async function holdSaves(page: Page, saved: (key: string) => unknown) {
  const waits = new Map<string, () => void>();
  await page.route('**/api/v1/multimedia/admin/devices/*', async (route) => {
    const key = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop()!);
    await new Promise<void>((r) => waits.set(key, r));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(saved(key)) });
  });
  return { asked: (key: string) => expect.poll(() => waits.has(key)).toBe(true), give: (key: string) => waits.get(key)!() };
}
