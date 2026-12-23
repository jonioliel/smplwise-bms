import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// SMALL-FINDINGS-2790: the owner's guide for going back to an earlier version (docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md) is read when
// something is already wrong, so every button, page and state it names is the one on the screen. Read from the guide's Hebrew part:
//   - every address "Arx › הגדרות › ..." is a group of the settings and a row of that group (screens/system-index.ts);
//   - every name in quotes is written, as a whole, in the file that draws it - or is listed below as words that are not a name on a screen.
// Node only, no page:
//   npx playwright test -c playwright.unit.config.ts tests/unit-rollback-runbook-names-2790.spec.ts

const at = (p: string) => fs.readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const guide = at('../../docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md').split('\n## Appendix')[0].replace(/\s*\n>? */g, ' '); // a name may be cut by the line's end
const src = (file: string) => at(`../src/${file}`);

/** A name on a screen of Arx, and the file that draws it. */
const ON_SCREEN: Record<string, string> = {
  'צור גיבוי לפני העדכון': 'screens/system-update.ts',
  'גרסה מותקנת': 'screens/system-update.ts',
  'צור גיבוי': 'screens/system-diagnostics-backup-view.ts',
  שחזר: 'screens/system-diagnostics-backup-view.ts',
  'אופן השחזור': 'screens/system-diagnostics-backup-view.ts',
  'אוטומטי · לפני עדכון': 'api/backup.ts',
  'התקנת האינטגרציה ב־Home Assistant': 'screens/system-diagnostics.ts',
  'עדכון ממתין': 'screens/system-diagnostics.ts',
  פעילה: 'screens/system-diagnostics.ts',
  'בריאות המערכת': 'screens/system-diagnostics-health-view.ts',
  'מצב מערכת': 'i18n/access-status.ts',
};
/** The choice in the restore dialog is drawn with what it does after it ("החלפה - ..."). */
const STARTS: Record<string, string> = { החלפה: 'screens/system-diagnostics-backup-view.ts' };
/** Words in quotes that are not a name on a screen of Arx. */
const WORDS = new Set([
  'הפעלה של גרסה אחרת', 'האחרון ברשימה', 'חזרה', 'מהחנות', 'רדומות', // the guide's own words
  'עדכון ידני', // the lab's bridge profile
  'לא ידוע', 'פטור', 'רשות', // what an older version reads in the data of a newer one (the table of section 5)
]);

const quoted = [...new Set([...guide.replace(/(?<=[א-ת])"(?=[א-ת](?![א-ת]))/g, '״').matchAll(/"([^"`|]+)"/g)].map((m) => m[1].trim()))];
const groups = (() => {
  const text = src('screens/system-index.ts');
  const heads = [...text.matchAll(/\n {4}id: '[\w-]+',\n {4}label: tr\('([^']+)'\)/g)];
  return new Map(heads.map((h, i) => [h[1], [...text.slice(h.index, heads[i + 1]?.index).matchAll(/label: tr\('([^']+)'\), href/g)].map((m) => m[1])] as const));
})();

test('the check reads the guide and the settings', () => {
  expect(quoted.length).toBeGreaterThan(10);
  expect(groups.size).toBeGreaterThan(5);
  expect(groups.get('תחזוקה ואבחון')).toContain('עדכונים');
});

test('every address in the settings is a group and a row of it', () => {
  const addresses = [...guide.matchAll(/Arx › הגדרות((?: › [^›,.;:()"]*[^›,.;:()"\s])*)/g)].map((m) => m[1].split(' › ').slice(1).map((x) => x.trim()));
  expect(addresses.length).toBeGreaterThan(4);
  const wrong = addresses.filter(([group, row]) => !groups.get(group)?.some((r) => row === r || row?.startsWith(`${r} `)));
  expect(wrong.map((a) => ['הגדרות', ...a].join(' › '))).toEqual([]);
  // and "הגדרות › ..." without "Arx" is the home system's own settings: only its backups are named
  const home = [...guide.matchAll(/(?<!Arx › )הגדרות › ([^,.;:()"]+)/g)].map((m) => m[1].trim());
  expect(home.filter((x) => !x.startsWith('מערכת › גיבויים'))).toEqual([]);
});

test('every name in quotes is on the screen it is said to be on', () => {
  expect(quoted.filter((q) => !(q in ON_SCREEN) && !(q in STARTS) && !WORDS.has(q)), 'not a name of a screen of Arx').toEqual([]);
  for (const [name, file] of Object.entries(ON_SCREEN)) expect(src(file).includes(`'${name}'`), `"${name}" in src/${file}`).toBe(true);
  for (const [name, file] of Object.entries(STARTS)) expect(src(file).includes(`tr('${name}`), `"${name}" in src/${file}`).toBe(true);
});

// SMALL-FINDINGS-2800: the two guides of the move from the earlier system name rows of the settings, with the group before the row or without it.
for (const doc of ['LEGACY_ACCEPTANCE_CHECKLIST_HE', 'MIGRATION_FROM_LEGACY_HE']) {
  test(`${doc}: every address in the settings is a row of it`, () => {
    const text = at(`../../docs/operations/${doc}.md`).replace(/ *\n>? *(?!\|)/g, ' ');
    const addresses = [...text.matchAll(/הגדרות((?: › [^›,.;:()|"—=`]*[^›,.;:()|"—=`\s])+)/g)].map((m) => m[1].split(' › ').slice(1).map((x) => x.trim()));
    expect(addresses.length).toBeGreaterThan(4);
    const rows = [...groups.values()].flat();
    const wrong = addresses.filter(([first, second]) => (groups.has(first) ? !groups.get(first)!.some((r) => r === second) : !rows.includes(first)));
    expect(wrong.map((a) => ['הגדרות', ...a].join(' › '))).toEqual([]);
    if (text.includes('גיבוי עכשיו')) expect(text).not.toContain('› גיבוי עכשיו'); // the row is "גיבוי ידני עכשיו"
  });
}
