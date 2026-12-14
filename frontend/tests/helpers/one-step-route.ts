import type { APIRequestContext, APIResponse, Page } from '@playwright/test';

/**
 * TEXTS-FLAKES-2660: a spec answers a request in ONE step. `const r = await route.fetch(); await route.fulfill({ response: r })` copies the
 * answer through Node in two, and the second step needs an object of the first that the closing page throws away: a page still loading when
 * its test ends fails the finished test with "route.fulfill: Fetch response has been disposed" or "route.fetch: Test ended" (eight release
 * gates, see docs/changes/REPORTS-FLAKES-2641.md). Guard and proof: tests/unit-one-step-route-2660.spec.ts.
 *
 * Which form:
 *  - the request goes to another address, the answer is not touched: `sendTo`;
 *  - the answer is held back: wait first, then `route.continue()`;
 *  - the answer is changed and stays the same during the test: read it before the page asks, then `route.fulfill({ json })`;
 *  - the answer is changed and follows the server: `answerChanged`, read through the spec's own request context, which outlives the page.
 */
export async function sendTo(page: Page, pattern: string | RegExp, target: (asked: URL) => string): Promise<void> {
  await page.route(pattern, (route) => route.continue({ url: target(new URL(route.request().url())) }));
}

/** Every answer to `pattern` is read from the server now, through `api`, and given to the page after `change`. `api` must not be the test's
 * own `page.request` or `request` (they close with the test): a `request.newContext()` of the file, disposed in `afterAll`. */
export async function answerChanged<T>(page: Page, pattern: string | RegExp, api: APIRequestContext, change: (body: T) => void): Promise<void> {
  await page.route(pattern, async (route) => {
    const answer: APIResponse = await api.get(route.request().url());
    const status = answer.status();
    if (!answer.ok()) return route.fulfill({ status, contentType: 'application/json', body: await answer.text() });
    const body = (await answer.json()) as T;
    change(body);
    return route.fulfill({ status, json: body });
  });
}
