import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { ADMIN, installFrigate, newFrigateMock } from './frigate-mocks';
import { gotoApp } from './helpers/app-ready';
import { installMfaMock, isPhone, openSecurity } from './mfa-screens-mocks';

// TOKENS-LASTUSED-2590 (owner plan 2026-12-07 item 4, answer 4a "addresses stay masked"): every kind of key Arx issues shows "last used"
// AND the masked network it was last used from, in the same form as the Home Assistant tokens already did - the phone keys, the
// passkeys, the phone app's saved sign-ins (My Account › Security) and the partner tokens (Settings › Connections › Partner interface).
// Against MOCKED wire contracts (documentation addresses only, RFC 5737 / RFC 3849); the server-side rule (never a full address stored
// or answered) is tests/test_tokens_lastused_2590.py.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tokens-lastused-2590.spec.ts --workers=2
// SW_SHOTS_DIR=<dir> also writes the compare-page pictures (desktop + phone, light + dark); the `shots` test asserts nothing about the
// new address, so the same file pictures the build before the change.

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const iso = (minsAgo: number) => new Date(Date.now() - minsAgo * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
const skipTablet = () => test.skip(test.info().project.name === 'tablet', 'desktop + phone');

const NET_APP = '198.51.100.0/24';
const NET_HA = '203.0.113.0/24';
const NET_DK = '2001:db8:1234::/48';
const NET_PK = '192.0.2.0/24';
const NET_PARTNER = '203.0.113.0/24';

/** The four account lists with a "last used from" each (the address keys are ignored by a build before the change). */
async function accountLists(page: Page) {
  await page.route('**/api/v1/auth/tokens', (r) =>
    json(r, {
      ha_listed: true, ha_reason: null, app_enabled: true,
      tokens: [
        { id: 'ha_0123456789abcdef0123', source: 'ha', kind: 'long_lived', name: 'Node-RED', client: null, created_at: '2026-09-29T08:00:00Z', last_used_at: iso(3),
          last_used_addr: null, expires_at: null, current: false, revocable: false, used_in_arx: true, arx_first_seen_at: iso(900), arx_last_seen_at: iso(3),
          arx_address: NET_HA, arx_agent: 'python-requests' },
        { id: 'arf_pixel7aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', source: 'arx', kind: 'app', name: 'Pixel 7 של דנה', client: 'android', created_at: '2026-11-10T08:00:00Z',
          last_used_at: iso(30), last_used_addr: NET_APP, expires_at: '2026-12-30T08:00:00Z', current: false, revocable: true, used_in_arx: false,
          arx_first_seen_at: null, arx_last_seen_at: null, arx_address: null, arx_agent: null },
      ],
    }),
  );
  await page.route('**/api/v1/auth/device-keys', (r) =>
    json(r, { keys: [{ id: 'dk_pixel000000000000001', label: 'Pixel 8 של דנה', auth_kind: 'biometric', platform: 'android', created_at: '2026-11-10T08:00:00Z',
      last_used_at: iso(45), last_used_addr: NET_DK, attested: 'hardware', counts: true }], auth_kind: 'biometric_or_screen_lock', attestation: 'preferred', max: 5 }),
  );
  await page.route('**/api/v1/auth/passkeys', (r) =>
    json(r, { available: true, rp_id: new URL(r.request().url()).hostname, origin: new URL(r.request().url()).origin, first_allowed: false, first_on: false, only_on: false,
      only_effective: false, credentials: [{ id: 'pk1', label: 'MacBook', created_at: '2026-11-02T08:00:00+00:00', last_used_at: iso(60 * 26), last_used_addr: NET_PK,
        synced: true, backed_up: true, transports: ['internal'], usable: true, user_verifying: true }] }),
  );
}

const PARTNER_SETTINGS = { api: true, webhooks: false, api_active: true, webhooks_active: false, go_live_permitted: true, values: { token_default_days: 90, token_max_days: 365 },
  ranges: {}, scopes: ['tickets.read', 'elevators.read'], restriction_kinds: ['installation', 'sites'], event_types: [], allowed_ports: [443], remote: false };
const PARTNER_TOKEN = { id: 'ptk_0123456789abcdef', client_id: 'pcl_1', label: 'קריאות', last4: 'Q7x2', scopes: ['tickets.read'], restriction_kind: 'installation',
  restriction_ids: [], departments: [], source_cidrs: [], personal: { ticket_text: true, ticket_people: false }, rate_per_min: 60, rate_per_hour: 1000,
  created_at: '2026-11-01T08:00:00Z', expires_at: '2027-01-30T08:00:00Z', last_used_at: iso(12), last_used_addr: NET_PARTNER, request_count: 42, revoked_at: null,
  state: 'active', owner_gone: false };

async function partnerCard(page: Page, query = '') {
  await installFrigate(page, newFrigateMock({ perms: [...ADMIN, 'partner.manage'] }));
  await page.route('**/api/v1/partners/**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/api\/v1\/partners\//, '');
    if (p === 'settings') return json(r, PARTNER_SETTINGS);
    if (p === 'clients') return json(r, { items: [{ id: 'pcl_1', label: 'חברת אחזקה', state: 'active', created_at: '2026-11-01T08:00:00Z', tokens: 1, endpoints: 0 }] });
    if (p === 'tokens') return json(r, { items: [PARTNER_TOKEN] });
    if (p === 'endpoints') return json(r, { items: [] });
    if (p === 'options') return json(r, { sites: [], buildings: [], floors: [], departments: [], templates: [] });
    return json(r, { items: [] });
  });
  await gotoApp(page, `/?design=a${query}#/system/setup`);
  const card = page.locator('sw-app system-setup sw-partner-api-card');
  await expect(card.locator('[data-partner-tab="tokens"]')).toBeVisible({ timeout: 20_000 });
  await card.locator('[data-partner-tab="tokens"]').click();
  await expect(card.locator('[data-partner-token]')).toBeVisible();
  return card;
}

/** The element that holds the network text (the `<bdi>` inside the marker, or the marker itself): its direction and bidi isolation. */
const netDir = (row: Locator) =>
  row.locator('[data-last-used-addr]').evaluate((el) => {
    const net = el.tagName === 'BDI' ? el : el.querySelector('bdi');
    const cs = net ? getComputedStyle(net) : null;
    return [cs?.direction, cs?.unicodeBidi];
  });

test('My Account › Security: every key list shows "last used" with the masked network, in the same form', async ({ page }) => {
  skipTablet();
  await installMfaMock(page);
  await accountLists(page);
  const { sec } = await openSecurity(page);

  const tokens = sec.locator('sw-access-tokens');
  const app = tokens.locator('[data-kind="app"]');
  await expect(app.locator('[data-last-used-addr]')).toHaveText(`· ${NET_APP}`);
  await expect(app.locator('[data-last-used-addr]')).toHaveAttribute('title', 'כתובת חלקית (רשת בלבד)');
  await expect(app).toContainText('בשימוש');
  // the Home Assistant token's "from outside" address keeps its place and now has the same marker and hint
  await expect(tokens.locator('[data-kind="long_lived"] [data-last-used-addr]')).toHaveText(`· ${NET_HA}`);

  const dk = sec.locator('sw-device-keys [data-device-key]');
  await expect(dk.locator('[data-last-used-addr]')).toHaveText(`· ${NET_DK}`);
  await expect(dk.locator('[data-last-used-addr]')).toHaveAttribute('title', 'כתובת חלקית (רשת בלבד)');

  const pk = sec.locator('sw-passkeys [data-pk-item]');
  await expect(pk.locator('[data-last-used-addr]')).toHaveText(NET_PK);
  await expect(pk.locator('[data-last-used-addr]')).toHaveAttribute('title', 'כתובת חלקית (רשת בלבד)');
  await expect(pk).toContainText('שימוש אחרון');

  // a network is never reordered: the address itself is laid out left to right inside the RTL row (an IPv6 /48 was not)
  for (const loc of [app, tokens.locator('[data-kind="long_lived"]'), dk, pk]) expect(await netDir(loc)).toEqual(['ltr', 'isolate']);
});

test('My Account › Security: a key never used shows no address', async ({ page }) => {
  skipTablet();
  await installMfaMock(page); // the shared mock: keys / passkeys never used, no address keys at all
  const { sec } = await openSecurity(page);
  await expect(sec.locator('sw-device-keys [data-device-key]').first()).toBeVisible();
  await expect(sec.locator('sw-passkeys [data-pk-item]').first()).toBeVisible();
  await expect(sec.locator('[data-last-used-addr]')).toHaveCount(0);
});

test('Settings › Connections › Partner interface: a token shows "last used" with the masked network', async ({ page }) => {
  skipTablet();
  const card = await partnerCard(page);
  const row = card.locator('[data-partner-token]');
  await expect(row.locator('[data-last-used-addr]')).toHaveText(NET_PARTNER);
  await expect(row.locator('[data-last-used-addr]')).toHaveAttribute('title', 'כתובת חלקית (רשת בלבד)');
  await expect(row).toContainText('שימוש אחרון');
  expect(await netDir(row)).toEqual(['ltr', 'isolate']);
});

// ---------------------------------------------------------------- compare-page pictures (SW_SHOTS_DIR only; before and after builds)

const SHOTS = process.env.SW_SHOTS_DIR || '';
test('shots: account security and partner tokens, light and dark', async ({ page }) => {
  skipTablet();
  test.skip(!SHOTS, 'SW_SHOTS_DIR not set');
  test.setTimeout(150_000);
  fs.mkdirSync(SHOTS, { recursive: true });
  const vp = isPhone(page) ? 'phone' : 'desktop';
  for (const scheme of ['light', 'dark'] as const) {
    const a = await page.context().newPage();
    await a.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await installMfaMock(a);
    await accountLists(a);
    const { sec } = await openSecurity(a, `&scheme=${scheme}`); // ACCOUNT-DARK-2600: the scheme itself, not only prefers-color-scheme
    await expect(a.locator('html')).toHaveAttribute('data-theme', scheme);
    for (const [name, sel] of [['tokens', 'sw-access-tokens'], ['device-keys', 'sw-device-keys'], ['passkeys', 'sw-passkeys']] as const) {
      const el = sec.locator(sel);
      await el.scrollIntoViewIfNeeded();
      await a.waitForTimeout(300);
      await el.screenshot({ path: path.join(SHOTS, `${name}-${vp}-${scheme}.png`) });
    }
    await a.close();
    const b = await page.context().newPage();
    await b.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const card = await partnerCard(b, `&scheme=${scheme}`);
    await expect(b.locator('html')).toHaveAttribute('data-theme', scheme);
    await card.locator('[data-partner-token]').scrollIntoViewIfNeeded();
    await b.waitForTimeout(300);
    await card.locator('[data-partner-token]').screenshot({ path: path.join(SHOTS, `partner-${vp}-${scheme}.png`) });
    await b.close();
  }
});
