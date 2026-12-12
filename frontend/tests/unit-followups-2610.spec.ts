import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetAutomationsMock } from '../src/api/automations-mock';
import type { Item } from '../src/api/automations';
import { DD_ROOM_EVENT, actionsPlacement } from '../src/components/page-actions-fit';
import { cardChips } from '../src/screens/automations-logic';

// FOLLOWUPS-2610: the small follow-ups of the 2.60 review (review_2600c L3, L4, L8) and the Akuvox read-only open questions 2 and 3.
// Pure logic and source checks (sw-page / header-fit / devices-layout / the settings and acceptance screens load Lit decorators):
//   npx playwright test -c playwright.unit.config.ts tests/unit-followups-2610.spec.ts
// The browser side: tests/evidence-camwall-one-row-2600.spec.ts (placement 3), tests/evidence-area-cams-paging-2600.spec.ts (the
// no-change phone save, fixture backend), tests/evidence-wiskey-live-validation-2390.spec.ts (the read-only line).

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = (f: string) => readFileSync(path.join(ROOT, 'frontend/src', f), 'utf8');

test.describe('L3: the wall row keeps room for the placement-3 chips after the title', () => {
  // the wall's bar at 1920 with the brand corner: 937 px of controls and 6 gaps of 8 px; the title row leaves 1220 px beside a 244 px title
  const BAR = [151, 175, 150, 193, 180, 44, 44];
  test('the chips room decides row or stack', () => {
    expect(actionsPlacement(BAR, 8, 1220, 1476)).toBe('row'); // no chips after the title (placements 1, 2, 4)
    expect(actionsPlacement(BAR, 8, 1220 - 321, 1476)).toBe('stack'); // placement 3: 297 px of chips + 2 x 12 px gaps after the title
    expect(actionsPlacement(BAR, 8, 2100 - 321, 2300)).toBe('row'); // a 2560 screen keeps one row with the chips
  });

  test('wiring: the shell publishes the room only in placement 3, sw-page reserves it and fits again when it changes', () => {
    const page = src('components/sw-page.ts');
    expect(page).toMatch(/const chipsRoom = px\(getComputedStyle\(this\)\.getPropertyValue\('--sw-dd-title-room'\)\);/);
    // CAMWALL-FILL-2620: the stack row is the header's full width (no start or end reserve there)
    expect(page).toMatch(/inner - title - px\(hs\.columnGap\) - chipsRoom, full\)/);
    // the row keeps that gap free in the layout too, so the chips land there
    expect(page).toMatch(/:host\(\[actions-inline\]\[data-actions='row'\]\) \.head \{\s*margin-inline-end: var\(--sw-dd-title-room, 0\);/);
    expect(page).toMatch(/window\.addEventListener\(DD_ROOM_EVENT, this\.onDdRoom\)/);
    expect(page).toMatch(/window\.removeEventListener\(DD_ROOM_EVENT, this\.onDdRoom\)/);
    expect(DD_ROOM_EVENT).toBe('sw-dd-title-room');
    const fit = src('shell/header-fit.ts');
    // HEADER-ORDER-2620: the room is kept while the title's row is waited for, and 0 once the chips took the row under the title
    expect(fit).toMatch(/const room = `\$\{res\.row !== 'title' && !waiting \? 0 : Math\.max\(0, Math\.round\(span \+ 2 \* DD_GAP\)\)\}px`;/);
    expect(fit).toMatch(/host\.style\.setProperty\('--sw-dd-span-room', room\);\s*window\.dispatchEvent\(new Event\(DD_ROOM_EVENT\)\);/);
    // a fallback to the own row frees the title's row: the page fits again
    expect(fit).toMatch(/host\.setAttribute\('data-dd-fallback', 'collision'\);\s*window\.dispatchEvent\(new Event\(DD_ROOM_EVENT\)\);/);
    const app = src('shell/sw-app.ts');
    expect(app).toMatch(/:host\(\[data-design='a'\]\[data-dd-head\]\[data-dd-place='3'\]\) \{\s*--sw-dd-title-room: var\(--sw-dd-span-room, 0\);/);
    expect(app.match(/--sw-dd-title-room:/g)?.length, 'set in placement 3 only').toBe(1);
  });
});

test('L4: an unchanged generated phone layout is not stored (the cameras-first order and the cards page stay)', () => {
  const lay = src('screens/devices-layout.ts');
  expect(lay).toMatch(/const keepAutoPhone = this\.variant === 'phone' && !this\.stored\('phone'\) && !!this\.stored\('desktop'\) && !this\.layoutDirty;/);
  expect(lay).toMatch(/const storeLayout = \(!extras \|\| this\.layoutDirty\) && !keepAutoPhone;/);
  expect(lay).toMatch(/tr\('לא היה שינוי: פריסת הטלפון נשארת אוטומטית\.'\)/);
  // the viewer's rule is unchanged: with no stored phone layout it is the generated, cameras-first one
  expect(lay).toMatch(/camerasFirstView\(\): boolean \{\s*return !this\.editing && this\.viewVariant\(\) === 'phone' && !this\.stored\('phone'\) && !!this\.stored\('desktop'\) && this\.camsFirst\(\);/);
  expect(src('i18n/lang/en/i18n/msg/devices.ts')).toContain("'לא היה שינוי: פריסת הטלפון נשארת אוטומטית.': 'Nothing changed: the phone layout stays automatic.'");
});

test('L8: the dropdown size setting says the wall\'s desktop bar keeps its compact controls', () => {
  const tabs = src('screens/system-tabs-mode.ts');
  expect(tabs).toMatch(/<p class="muted wallnote" data-dd-size-wall-note>\$\{tr\('מסך הקיר במחשב משתמש תמיד בבקרות הקטנות, כדי שכולן ייכנסו בשורה אחת\.'\)\}<\/p>/);
  expect(src('i18n/lang/en/i18n/msg/system-b.ts')).toContain("'מסך הקיר במחשב משתמש תמיד בבקרות הקטנות, כדי שכולן ייכנסו בשורה אחת.': 'The camera wall on a computer always uses the small controls, so they all fit on one row.'");
  // the wall itself is unchanged: the small size on the desktop bar (the one row of CAMWALL-ONE-ROW-2600)
  expect(src('screens/live-wall.ts')).toMatch(/const DESK_DD_SIZE = 'sm';/);
});

test.describe('Akuvox open question 2: a stored item that unlocks a read-only station\'s lock is flagged', () => {
  const TEXT = 'פותח מנעול של עמדה בקריאה בלבד – לא יופעל';
  test('the server\'s warning becomes a "bad" chip on the card (and the row\'s fault chip)', async () => {
    const m = resetAutomationsMock({ user: 'installer' });
    const items = (await m.list({ limit: 500 })).items;
    const base = items.find((i) => i.kind === 'automation')!;
    expect(cardChips(base).some((c) => c.id === 'station_read_only')).toBe(false);
    const flagged: Item = { ...base, warnings: [...base.warnings, { code: 'station_read_only', message: TEXT }] };
    const chip = cardChips(flagged).find((c) => c.id === 'station_read_only');
    expect(chip).toEqual({ id: 'station_read_only', label: TEXT, tone: 'bad' });
  });

  test('the scene card shows the same line; the English text exists', () => {
    expect(src('screens/scenes-panel.ts')).toMatch(/i\.warnings\.some\(\(w\) => w\.code === 'station_read_only'\) \? html`<div class="rolock" role="note" data-scene-read-only-lock>/);
    expect(src('i18n/lang/en/i18n/msg/api-automation.ts')).toContain(`'${TEXT}': 'Opens a lock of a read-only station – it will not run'`);
  });
});

test('Akuvox open question 3: the acceptance page says a read-only station has no pulse', () => {
  const page = src('screens/system-wiskey-validation.ts');
  expect(page).toMatch(/if \(s\.read_only\) return html`<p class="muted" data-lv-pulse-read-only>/);
  // before the "no permission" line
  expect(page.indexOf('data-lv-pulse-read-only')).toBeLessThan(page.indexOf('data-lv-pulse-off'));
  expect(src('api/generated/wire-wiskey-validation.ts')).toMatch(/can_pulse: boolean;\s*read_only: boolean;/);
  expect(src('api/wiskey-validation.ts')).toMatch(/read_only: boolean;/);
});
