import type { OffboxTargetIn } from '../api/backup-offbox';
import type { EditFields } from './shared-edit';

/** LOST-EDITS-REST-2830: a target of the off-box backup as one flat form (components/shared-edit.ts): every setting is a field of its own. The
 * credentials are not in it: they are write-only, and what was typed is what is saved. */
export type FlatTarget = Record<string, string | number | boolean | undefined>;
type Settings = Pick<OffboxTargetIn, 'name' | 'enabled' | 'config' | 'retention'>;

export const flatTarget = (t: Settings): FlatTarget => ({
  name: t.name, enabled: t.enabled,
  // a number typed in the form is text until it is sent (toRequest), so a saved one is compared as text
  ...Object.fromEntries(Object.entries(t.config).map(([k, v]) => [`config.${k}`, typeof v === 'number' ? String(v) : v])),
  ...Object.fromEntries(Object.entries(t.retention).map(([k, v]) => [`retention.${k}`, v])),
});

const under = (v: FlatTarget, part: string): [string, string | number | boolean][] =>
  Object.entries(v).flatMap(([k, x]) => (k.startsWith(`${part}.`) && x !== undefined ? [[k.slice(part.length + 1), x] as [string, string | number | boolean]] : []));

export const targetOf = (v: FlatTarget): Settings => ({
  name: String(v.name), enabled: v.enabled === true, config: Object.fromEntries(under(v, 'config')),
  retention: Object.fromEntries(under(v, 'retention')) as unknown as Settings['retention'],
});

export const targetFields = (...all: FlatTarget[]): EditFields<FlatTarget, string> =>
  Object.fromEntries([...new Set(all.flatMap((v) => Object.keys(v)))].map((k) => [k, { of: [k] }]));
