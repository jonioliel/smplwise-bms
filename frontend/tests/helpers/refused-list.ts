import { expect, type Locator, type Page } from '@playwright/test';
import { openForms, type Answer, type Sent } from './form-page';

// Shared by unit-select-refused-2850.spec.ts and unit-select-refused-rest-2850.spec.ts: a screen whose lists save the moment something is chosen,
// against a server that refuses.

export const WHY = 'השרת לא קיבל את השינוי.';
const NO: Answer = { status: 409, body: { code: 'refused_here', user_message: WHY, retryable: false, correlation_id: 'c', details: {} } };

/** One screen: what it reads, and `refuse` turned off lets a save through. */
export class Server {
  refuse = true;
  readonly writes: Sent[] = [];
  constructor(private readonly read: (s: Sent) => unknown, private readonly save: (s: Sent) => unknown = () => ({})) {}
  readonly answer = (s: Sent): Answer | undefined => {
    if (s.method === 'GET') {
      const body = this.read(s);
      return body === undefined ? undefined : { body };
    }
    this.writes.push(s);
    return this.refuse ? NO : { body: this.save(s) };
  };
}

export const openScreen = (page: Page, screen: string, server: Server) => openForms(page, [`import '../${screen}';`], server.answer);

/** `to` chosen by hand; the answer came and the screen drew it. */
export async function choose(server: Server, list: Locator, to: string): Promise<void> {
  const before = server.writes.length;
  await list.selectOption(to);
  await expect.poll(() => server.writes.length).toBeGreaterThan(before);
  await expect(list).toBeEnabled();
  await list.page().waitForLoadState('networkidle');
  await list.page().evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Refused twice (a value, then the same one again), and the list shows `saved` each time. Soft: one run names every list that does not. */
export async function refused(server: Server, name: string, list: Locator, saved: string, to: string): Promise<void> {
  await expect(list, name).toHaveValue(saved);
  for (const time of ['first', 'again']) {
    await choose(server, list, to);
    await expect.soft(list, `${name}, refused ${time}`).toHaveValue(saved, { timeout: 1000 });
    if ((await list.inputValue()) !== saved) return; // the same value cannot be chosen again
  }
}
