import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RECORDING_PAGES, allPages, needOf, pageAreas, permitted } from '../src/page-access/model';

// PAGE-ACCESS-2770: the server's list of pages (smplwise_vms/backend/smplwise/page_catalogue.json) is the tree the screen draws - the same
// addresses, the same permissions, the same scope. The server limits a person by that file, the menu by shell/nav.ts: a page that stands in
// one of them only would be drawn and refused, or closed and still reachable. docs/changes/PAGE-ACCESS-2770-ROUTES.md: how to add a page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-catalogue-2770.spec.ts --workers=1

interface CataloguePage {
  href: string;
  also: string[];
  area: string;
  tags: string[];
  needs: string[];
  also_needs?: string[];
  installation_only: boolean;
  uses: string[];
}
const FILE = 'smplwise_vms/backend/smplwise/page_catalogue.json';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const catalogue = JSON.parse(readFileSync(path.join(root, FILE), 'utf8')) as { version: number; pages: CataloguePage[]; unowned: Record<string, string> };
const byHref = new Map(catalogue.pages.map((p) => [p.href, p]));

const areas = pageAreas();
const pages = allPages(areas);
const areaOf = new Map(areas.flatMap((a) => a.groups.flatMap((g) => g.pages.map((p) => [p.href, a.id] as const))));

/** Does the page open to a person who holds exactly these permissions (at the installation, or below it only)? */
const opens = (href: string, held: readonly string[], belowOnly = false): boolean => permitted(href, (p, installationOnly) => held.includes(p) && !(belowOnly && installationOnly));
/** What the page asks in addition to one of its `needs` (shell/nav.ts TAB_ALSO_NEEDS and the WisKey tabs): found by asking, not by a list. */
function alsoNeeds(href: string): string[] {
  const asked = new Set<string>();
  permitted(href, (p) => !!asked.add(p));
  const need = needOf(href);
  return opens(href, need) ? [] : [...asked].filter((p) => !need.includes(p));
}
/** The permissions count at the installation only: everything held below it does not open the page. */
const installationOnly = (href: string): boolean => {
  const all = [...needOf(href), ...alsoNeeds(href)];
  return all.length > 0 && !opens(href, all, true);
};
const line = (href: string): string =>
  JSON.stringify({ href, also: pages.find((p) => p.href === href)?.also ?? [], area: areaOf.get(href), tags: RECORDING_PAGES.includes(href) ? ['recordings'] : [], needs: needOf(href), ...(alsoNeeds(href).length ? { also_needs: alsoNeeds(href) } : {}), installation_only: installationOnly(href), uses: [] });

test('the catalogue of the server holds every page of the tree and nothing else', () => {
  const missing = pages.filter((p) => !byHref.has(p.href)).map((p) => line(p.href));
  expect(missing, `pages of src/page-access/model.ts pageAreas() that ${FILE} does not have. Add these lines to "pages" and fill "uses" with the permissions of the page's actions`).toEqual([]);
  const extra = catalogue.pages.filter((p) => !areaOf.has(p.href)).map((p) => p.href);
  expect(extra, `pages of ${FILE} that no menu entry leads to: remove them, or add the page to src/page-access/model.ts`).toEqual([]);
  expect(catalogue.pages.map((p) => p.href), `${FILE} keeps the order of the menu`).toEqual(pages.map((p) => p.href));
});

test('a page has the same other addresses, area and recordings tag on both sides', () => {
  const side = (href: string, also: readonly string[], area: string | undefined, rec: boolean) => ({ href, also: [...also], area, rec });
  expect(catalogue.pages.map((p) => side(p.href, p.also, p.area, p.tags.includes('recordings'))), `${FILE}: "also", "area" and "tags" follow the page tree (tags: ["recordings"] = RECORDING_PAGES)`).toEqual(
    pages.map((p) => side(p.href, p.also, areaOf.get(p.href), RECORDING_PAGES.includes(p.href))),
  );
});

test('a page asks the same permissions, at the same scope, on both sides', () => {
  const wrong = pages
    .map((p) => ({ href: p.href, want: { needs: [...needOf(p.href)].sort(), also_needs: alsoNeeds(p.href).sort(), installation_only: installationOnly(p.href) }, got: byHref.get(p.href) }))
    .filter(({ want, got }) => got && JSON.stringify(want) !== JSON.stringify({ needs: [...got.needs].sort(), also_needs: [...(got.also_needs ?? [])].sort(), installation_only: got.installation_only }))
    .map(({ href, want, got }) => `${href}: the menu asks ${JSON.stringify(want)}, the catalogue says ${JSON.stringify({ needs: got?.needs, also_needs: got?.also_needs ?? [], installation_only: got?.installation_only })}`);
  expect(wrong, `shell/nav.ts (TAB_PERMISSIONS, TAB_ALSO_NEEDS, INSTALLATION_ONLY_HREFS, tabAllowed) and ${FILE} disagree: correct "needs", "also_needs" and "installation_only" there`).toEqual([]);
});

test('the scope is really read from the menu: a floor holder opens the wall and not the electricity meters', () => {
  expect([installationOnly('#/live/wall'), installationOnly('#/infra/electricity/meters'), installationOnly('#/wiskey/overview'), installationOnly('#/wiskey/external'), installationOnly('#/live')]).toEqual([false, true, true, false, false]);
  expect(alsoNeeds('#/tickets/rfqs')).toEqual(['tickets.view']);
});
