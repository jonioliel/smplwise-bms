import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// SETTINGS-SPLIT-2640 (docs/changes/SETTINGS-SPLIT-2640.md): the settings screen's own chunk is downloaded on every device (phones and
// tablets too) before its first page is drawn. The rows of every tab that has a chunk of its own (CR-DIAG-TABS-2440) moved out of
// screens/system-diagnostics.ts into a view module that comes with that chunk (screens/system-diagnostics-<tab>-view.ts) and registers
// the tab's body in `SystemDiagnostics.tabViews`; the screen keeps the state, the loaders, the save, the first page and "גשר Arx".
// Node only: the import graph is read from the sources, as in tests/unit-diag-tabs-2440.spec.ts (whose budget covers the size).
//   npx playwright test -c playwright.unit.config.ts tests/unit-settings-split-2640.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '..', 'src');
const read = (rel: string): string => readFileSync(path.join(SRC, rel), 'utf8');
const code = (rel: string): string => read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');

function resolveModule(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  for (const c of [`${base}.ts`, `${base}/index.ts`, base]) if (c.endsWith('.ts') && existsSync(path.join(SRC, c))) return c;
  return null;
}

const importCache = new Map<string, string[]>();
function staticImports(rel: string): string[] {
  const hit = importCache.get(rel);
  if (hit) return hit;
  const out: string[] = [];
  for (const m of code(rel).matchAll(/(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:([^'";]*?)\s+from\s+)?['"]([^'"]+)['"]/g)) {
    if (m[1]) continue;
    const names = m[2] ? /^\{([\s\S]*)\}$/.exec(m[2].trim()) : null;
    if (names && names[1].split(',').map((s) => s.trim()).filter(Boolean).every((s) => s.startsWith('type '))) continue;
    const to = resolveModule(rel, m[3]);
    if (to) out.push(to);
  }
  importCache.set(rel, out);
  return out;
}

function closure(roots: string[]): Set<string> {
  const seen = new Set<string>();
  const stack = [...roots];
  while (stack.length) {
    const f = stack.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    for (const n of staticImports(f)) stack.push(n);
  }
  return seen;
}

function sources(): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const n of readdirSync(path.join(SRC, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${n.name}` : n.name;
      if (n.isDirectory()) walk(rel);
      else if (/\.ts$/.test(n.name) && !/\.d\.ts$/.test(n.name)) out.push(rel);
    }
  };
  walk('');
  return out;
}

const SCREEN = 'screens/system-diagnostics.ts';
/** tab chunk name -> the tab id(s) its view registers (both access tabs of layout b share one chunk). */
const VIEWS: Record<string, string[]> = {
  media: ['media'],
  map: ['map'],
  access: ['ACCESS_TAB', 'VOICE_TAB'],
  remote: ['remote'],
  devices: ['devices'],
  health: ['health'],
  backup: ['backup'],
  support: ['support'],
};
const chunkOf = (g: string): string => `screens/system-diagnostics-${g}.ts`;
const viewOf = (g: string): string => `screens/system-diagnostics-${g}-view.ts`;

test('each view comes with its tab\'s chunk (its last import), and nothing else imports it', () => {
  const all = sources();
  const views = all.filter((f) => /^screens\/system-diagnostics-[a-z]+-view\.ts$/.test(f)).sort();
  expect(views).toEqual(Object.keys(VIEWS).map(viewOf).sort());
  const eager = closure(['main.ts']);
  const own = closure([SCREEN]);
  for (const g of Object.keys(VIEWS)) {
    const imports = staticImports(chunkOf(g));
    expect(imports[imports.length - 1], chunkOf(g)).toBe(viewOf(g));
    expect(own.has(viewOf(g)), `${viewOf(g)} in the screen's own chunk`).toBe(false);
    expect(eager.has(viewOf(g)), `${viewOf(g)} in the entry chunk`).toBe(false);
    const importers = all.filter((f) => f !== viewOf(g) && read(f).includes(`system-diagnostics-${g}-view'`));
    expect(importers, viewOf(g)).toEqual([chunkOf(g)]);
  }
});

test('each view registers the body of its tab(s) and exports nothing; the screen keys a chunk for each of those tabs', () => {
  const screen = code(SCREEN);
  const map = screen.slice(screen.indexOf('export const TAB_CHUNKS'), screen.indexOf('};', screen.indexOf('export const TAB_CHUNKS')));
  for (const [g, ids] of Object.entries(VIEWS)) {
    const view = code(viewOf(g));
    expect(view, viewOf(g)).toContain("import { SystemDiagnostics } from './system-diagnostics';");
    expect(view, `${viewOf(g)} exports nothing`).not.toMatch(/(^|\n)\s*export\s/);
    for (const id of ids) {
      const key = /^[A-Z_]+$/.test(id) ? `[${id}]` : id;
      expect(view, `${viewOf(g)} registers ${id}`).toMatch(new RegExp(`SystemDiagnostics\\.tabViews${/^\[/.test(key) ? `\\[${id}\\]` : `\\.${id}`} = render\\w+;`));
      expect(map, `TAB_CHUNKS keys ${id}`).toMatch(new RegExp(`(^|\\s)${/^\[/.test(key) ? `\\[${id}\\]` : id}:`));
    }
  }
});

test('the screen draws a moved tab only through the registry, after its chunk landed; the moved rows are not left on the screen', () => {
  const screen = code(SCREEN);
  expect(screen).toContain('static readonly tabViews: Partial<Record<string, (h: SystemDiagnostics) => unknown>> = {};');
  const body = screen.slice(screen.indexOf('private renderTab()'), screen.indexOf('render() {', screen.indexOf('private renderTab()')));
  expect(body.indexOf("chunk !== 'ready'")).toBeGreaterThan(0);
  expect(body.indexOf("chunk !== 'ready'")).toBeLessThan(body.indexOf('const view = SystemDiagnostics.tabViews[this.tab];'));
  expect(body).toContain('if (view) return view(this);');
  for (const name of ['renderMedia', 'renderMap', 'renderAccessControl', 'renderAccessVoice', 'renderRemote', 'renderDevices', 'renderHealth', 'renderBackup', 'renderSupport', 'renderRestoreDialog', 'renderPushHelpDialog']) {
    expect(screen, name).not.toMatch(new RegExp(`\\b${name}\\(`));
  }
  // the tabs that stay: the first page (its cards are static, tests/unit-diag-tabs-2440.spec.ts) and "גשר Arx" (no chunk)
  expect(body).toContain("this.tab === 'general' ? this.renderGeneral()");
  expect(body).toContain("this.tab === 'ha' ? this.renderHa()");
});

test('every element a view draws is defined by the entry, the screen or the view\'s own chunk', () => {
  const def = new Map<string, string>();
  for (const f of sources()) for (const m of read(f).matchAll(/@customElement\(\s*['"]([a-z][a-z0-9]*-[a-z0-9-]+)['"]\s*\)/g)) def.set(m[1], f);
  const eager = closure(['main.ts']);
  for (const g of Object.keys(VIEWS)) {
    const reach = closure([chunkOf(g)]);
    // a dialog with a chunk of its own (a `*-lazy.ts` chunkLoader) is drawn only after its loader settled (HEALTH-WARN-2620)
    for (const f of [...reach]) {
      if (!/-lazy\.ts$/.test(f)) continue;
      for (const m of code(f).matchAll(/chunkLoader\(\s*\(\)\s*=>\s*import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
        const to = resolveModule(f, m[1]);
        if (to) reach.add(to);
      }
    }
    const missing = [...code(viewOf(g)).matchAll(/<([a-z][a-z0-9]*-[a-z0-9-]+)[\s>/]/g)]
      .map((m) => m[1])
      .filter((tag) => def.has(tag) && !reach.has(def.get(tag)!) && !eager.has(def.get(tag)!));
    expect([...new Set(missing)], viewOf(g)).toEqual([]);
  }
});

test('the modules only the moved rows used left the settings screen\'s own chunk', () => {
  const eager = closure(['main.ts']);
  const own = [...closure([SCREEN])].filter((f) => !eager.has(f));
  // CAMWALL-REDESIGN-2630's wall rows brought wall-layout / wall-filter in; the backup, quality and Android rows brought the rest
  for (const f of ['screens/wall-layout.ts', 'screens/wall-filter.ts', 'screens/wall-phone-bar.ts', 'map/quality-ladder.ts', 'api/backup-offbox.ts', 'i18n/backup-offbox-restore.ts', 'i18n/backup-password.ts', 'arx/android-download.ts']) {
    expect(own, f).not.toContain(f);
  }
});
