/** LOST-EDITS-REST-B-2830: the thresholds, the door pairs and the sections of the insights as a form that another manager may be saving too, free of Lit. A field
 * is named as the server names it ("doors.min_open_s"); a pair is found by the sensor of its door. */
import type { EditFields } from '../components/shared-edit';
import { SharedRows, type RowForm } from '../components/shared-rows';
import { SECTION_IDS, type DoorPair, type InsightSettings, type RunsMode, type SectionId } from '../api/insights';
import { BOUNDS, numberOf, toForm, type NumKey, type SettingsForm } from './model';

export type SettingsEdit = SharedRows<'doors.pairs', DoorPair>;
const NUMS = Object.keys(BOUNDS) as NumKey[];
const numField = (k: NumKey): string => `${BOUNDS[k].group}.${k}`;
const FIELDS: EditFields<RowForm, string> = {
  ...Object.fromEntries([...NUMS.map(numField), 'waste.night_from', 'waste.night_to', 'report.generator_runs'].map((f) => [f, { of: [f] }])),
  'waste.domains': { of: ['waste.domains'], list: true }, 'report.sections': { of: ['report.sections'], list: true },
};

export interface SettingsDraft extends SettingsForm { sections: SectionId[]; runs: RunsMode }

const plain = (d: SettingsDraft): RowForm => ({
  ...Object.fromEntries(NUMS.map((k) => [numField(k), d.nums[k]])), 'waste.night_from': d.nightFrom, 'waste.night_to': d.nightTo, 'waste.domains': d.domains,
  'report.sections': SECTION_IDS.filter((s) => d.sections.includes(s)), 'report.generator_runs': d.runs,
});
const draftFrom = (s: InsightSettings): SettingsDraft => ({ ...toForm(s), sections: s.report.sections, runs: s.report.generator_runs });

export const openSettings = (s: InsightSettings): SettingsEdit => new SharedRows({ key: (p) => p.sensor_entity_id, send: (p) => p, plain: FIELDS }, { 'doors.pairs': s.doors.pairs }, plain(draftFrom(s)));
export const readSettings = (e: SettingsEdit, s: InsightSettings): void => e.rowsRead({ 'doors.pairs': s.doors.pairs }, plain(draftFrom(s)));
export const savedSettings = (e: SettingsEdit, sent: RowForm, s: InsightSettings): void => e.rowsSaved(sent, { 'doors.pairs': s.doors.pairs }, plain(draftFrom(s)));

/** The form as the page draws it. */
export function draftOf(e: SettingsEdit): SettingsDraft {
  const d = e.draft as Record<string, string> & { 'waste.domains': string[]; 'report.sections': SectionId[]; 'report.generator_runs': RunsMode };
  return {
    nums: Object.fromEntries(NUMS.map((k) => [k, d[numField(k)]])) as Record<NumKey, string>, nightFrom: d['waste.night_from']!, nightTo: d['waste.night_to']!, domains: d['waste.domains'],
    pairs: e.rows('doors.pairs'), sections: d['report.sections'], runs: d['report.generator_runs'],
  };
}
export function editSettings(e: SettingsEdit, d: SettingsDraft): void {
  e.set(plain(d));
  e.setRows('doors.pairs', d.pairs);
}

/** A pair in its window: `door` is the one it had when the window was opened, '' for a new pair. */
export interface PairEdit { door: string; pair: DoorPair }
/** The door already has another pair. A pair is known by its door, so a second one would take the place of the first. */
export const pairTaken = (pairs: readonly DoorPair[], ed: PairEdit): boolean => ed.pair.sensor_entity_id !== ed.door && pairs.some((p) => p.sensor_entity_id === ed.pair.sensor_entity_id);
export const withPair = (pairs: readonly DoorPair[], ed: PairEdit): DoorPair[] => {
  const known = !!ed.door && pairs.some((p) => p.sensor_entity_id === ed.door);
  return known ? pairs.map((p) => (p.sensor_entity_id === ed.door ? ed.pair : p)) : [...pairs, ed.pair];
};

/** What is sent. The sections always are: a save is also the answer about a section that a newer version added, and that nobody chose yet. */
export function settingsBody(e: SettingsEdit): { changes: RowForm; was: RowForm } {
  const { changes, was } = e.body();
  const typed = (form: RowForm): RowForm => ({ ...form, ...Object.fromEntries(NUMS.map(numField).filter((f) => f in form).map((f) => [f, numberOf(form[f] as string)])) });
  return { changes: { ...typed(changes), 'report.sections': e.draft['report.sections'] }, was: { ...typed(was), 'report.sections': e.base['report.sections'] } };
}
export const numOf = (field: string): NumKey | undefined => NUMS.find((k) => numField(k) === field);
