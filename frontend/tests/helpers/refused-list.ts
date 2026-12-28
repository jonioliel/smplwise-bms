import { expect, type Locator, type Page } from '@playwright/test';
import { openForms, type Answer, type Sent } from './form-page';

// Shared by unit-select-refused-2850.spec.ts and unit-select-refused-rest-2850.spec.ts: a screen whose lists save the moment something is chosen,
// against a server that refuses.

export const WHY = 'השרת לא קיבל את השינוי.';
const NO: Answer = { status: 409, body: { code: 'refused_here', user_message: WHY, retryable: false, correlation_id: 'c', details: {} } };

/** One screen: what it reads, and `refuse` turned off lets a save through. */
export class Server {
  refuse = true;
  /** saves that were sent and wait for their answer */
  held = 0;
  private gate: Promise<void> = Promise.resolve();
  readonly writes: Sent[] = [];
  constructor(private readonly read: (s: Sent) => unknown, private readonly save: (s: Sent) => unknown = () => ({})) {}
  /** From now on a save waits for its answer until the function that comes back is called. */
  hold(): () => void {
    let go = (): void => undefined;
    this.gate = new Promise((r) => (go = r));
    return go;
  }
  async wait(): Promise<void> {
    this.held += 1;
    await this.gate;
    this.held -= 1;
  }
  readonly answer = (s: Sent): Answer | undefined => {
    if (s.method === 'GET') {
      const body = this.read(s);
      return body === undefined ? undefined : { body };
    }
    this.writes.push(s);
    return this.refuse ? NO : { body: this.save(s) };
  };
}

export async function openScreen(page: Page, screens: string | string[], server: Server): Promise<void> {
  await openForms(page, [screens].flat().map((s) => `import '../${s}';`), server.answer);
  await page.route('**/api/v1/**', async (route) => {
    if (route.request().method() !== 'GET') await server.wait();
    await route.fallback();
  });
}

const drawn = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** `to` chosen by hand; `meanwhile` runs while the save is on its way, and then the answer came and the screen drew it. */
export async function choose(server: Server, list: Locator, to: string, meanwhile?: () => Promise<void>): Promise<void> {
  const before = server.writes.length;
  const go = server.hold();
  await list.selectOption(to);
  await expect.poll(() => server.held).toBe(1);
  await drawn(list.page());
  await meanwhile?.();
  go();
  await expect.poll(() => server.writes.length).toBeGreaterThan(before);
  await expect(list).toBeEnabled();
  await list.page().waitForLoadState('networkidle');
  await drawn(list.page());
}

/** What the list shows while the save is on its way; `open` = it is not disabled then. */
export type Meanwhile = 'chosen' | 'chosen, open' | 'saved';

/** Refused twice (a value, then the same one again), and the list shows `saved` each time. Soft: one run names every list that does not. */
export async function refused(server: Server, name: string, list: Locator, saved: string, to: string, meanwhile: Meanwhile = 'chosen'): Promise<void> {
  await expect(list, name).toHaveValue(saved);
  for (const time of ['first', 'again']) {
    await choose(server, list, to, async () => {
      await expect.soft(list, `${name}, while it is saved`).toHaveValue(meanwhile === 'saved' ? saved : to, { timeout: 1000 });
      if (meanwhile !== 'chosen, open') await expect.soft(list, `${name}, while it is saved`).toBeDisabled({ timeout: 1000 });
    });
    await expect.soft(list, `${name}, refused ${time}`).toHaveValue(saved, { timeout: 1000 });
    if ((await list.inputValue()) !== saved) return; // the same value cannot be chosen again
  }
}
