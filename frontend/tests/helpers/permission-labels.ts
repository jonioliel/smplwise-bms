import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ACCESS-NAMES-AUTOMATIONS-2780: the permission names as the server sends them with `GET /access/roles`, read from its own catalogue
// (services/rbac_admin_text.py). A mock that answers `labels: {}` shows an administrator codes no installation shows, and a copy of the
// table here would go stale.
const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../smplwise_vms/backend/smplwise/services/rbac_admin_text.py');
const MODULE = { he: 'ניהול השירות', en: 'Service management' } as const; // the default name of the tickets module (`{module}`)
const STRING = String.raw`"((?:[^"\\]|\\.)*)"`;
const ROW = new RegExp(String.raw`^\s*"([a-z_]+(?:\.[a-z_]+)+)":\s*\(\s*${STRING},\s*${STRING}`, 'gm');

export function permissionLabels(lang: 'he' | 'en' = 'he'): Record<string, string> {
  const source = readFileSync(FILE, 'utf8');
  const out: Record<string, string> = {};
  for (const [, code, he, en] of source.matchAll(ROW)) out[code] = (JSON.parse(`"${lang === 'en' ? en : he}"`) as string).replaceAll('{module}', MODULE[lang]);
  if (Object.keys(out).length < 150) throw new Error(`only ${Object.keys(out).length} permission names read from ${FILE}`);
  return out;
}
