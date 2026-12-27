/** Alarm rules with a dry run (T052): trigger × scope × window × cooldown → a VMS notification; never a device command. */
import { del, get, patch, path, post } from './client';
import type * as Wire from './generated/wire-rules';
import { tr } from '../i18n/msg/api-automation';
import { tr as trTime } from '../i18n/msg/time'; // CR-I18N-UNITS-2442: the weekday letters

export interface RuleTrigger {
  types: string[];
  sources: string[];
  severity_min: 'info' | 'alert' | 'critical';
}
interface RuleScope {
  site_ids: string[];
  building_ids: string[];
  floor_ids: string[];
  zone_ids: string[];
  camera_ids: string[];
  entity_ids: string[];
}
interface RuleWindow {
  days: string[];
  from: string | null;
  to: string | null;
}
export interface RuleAction {
  kind: 'notify' | 'ha_notify' | 'announce';
  message: string;
  /** announce (MU2): speak the message in a room (`area`, ref = the area id) or on one speaker (`device`, ref = its key). */
  scope?: 'area' | 'device' | null;
  ref?: string | null;
  /** ha_notify: the notify.<service> in Home Assistant (e.g. mobile_app_phone). */
  service?: string | null;
}
export interface RuleBody {
  name: string;
  description: string;
  enabled: boolean;
  owner: 'local' | 'ha';
  ha_automation_id: string | null;
  trigger: RuleTrigger;
  scope: RuleScope;
  window: RuleWindow;
  cooldown_s: number;
  actions: RuleAction[];
}
/* The wire shapes are the backend's response models (smplwise_vms/backend/smplwise/wire/rules.py), generated into
 * ./generated/wire-rules.ts: a field the server renames or drops is a compile error here (code review 07:F8 step 2). The server passes a
 * rule's trigger / scope / window / actions through as stored (documents); they keep the body's hand-written shapes above. */
export interface Rule extends RuleBody, Omit<Wire.AlarmRule, keyof RuleBody> {}
/** What an editor and a save send of a stored rule: the body alone. `hidden_cameras` (CAMERA-DENY-REPORTS-2780) and
 * `hidden_entities` (RULES-DEVICES-2830) stay behind - the server keeps the cameras and the devices it did not show. */
export function ruleBody(r: Rule): RuleBody {
  const { name, description, enabled, owner, ha_automation_id, trigger, scope, window, cooldown_s, actions } = r;
  return JSON.parse(JSON.stringify({ name, description, enabled, owner, ha_automation_id, trigger, scope, window, cooldown_s, actions })) as RuleBody;
}
export type DryRunRow = Wire.RuleDryRunRow;
export type DryRunResult = Wire.RuleDryRun;
export type RuleAlert = Wire.RuleAlertRow;

export const emptyRule = (): RuleBody => ({
  name: '',
  description: '',
  enabled: true,
  owner: 'local',
  ha_automation_id: null,
  trigger: { types: [], sources: [], severity_min: 'info' },
  scope: { site_ids: [], building_ids: [], floor_ids: [], zone_ids: [], camera_ids: [], entity_ids: [] },
  window: { days: [], from: null, to: null },
  cooldown_s: 300,
  actions: [{ kind: 'notify', message: '' }],
});

export const listRules = () => get<Omit<Wire.AlarmRuleList, 'rules'> & { rules: Rule[] }>('rules');
export const createRule = (body: RuleBody) => post<Rule>('rules', body);
/** What the editor was given of the cameras and the devices of a rule: the server takes out only what was shown. */
export const ruleShown = (r: Rule) => ({ camera_ids: [...(r.scope.camera_ids ?? [])], entity_ids: [...(r.scope.entity_ids ?? [])] });
export const updateRule = (id: string, body: RuleBody & { revision: number; shown: ReturnType<typeof ruleShown> }) => patch<Rule>(path`rules/${id}`, body);
export const deleteRule = (id: string) => del(path`rules/${id}`);
/** `ruleId`: the stored rule being edited, so the run covers its cameras the editor was not shown too. */
export const dryRunRule = (rule: RuleBody, hours = 24, ruleId: string | null = null) => post<DryRunResult>('rules/dry-run', { rule, hours, ...(ruleId ? { rule_id: ruleId } : {}) });
// CR-FE-DEAD-CODE-2442 (O15 a): no caller yet - kept; built ahead by T052 (alarm rules dry run).
export const dryRunStored = (ruleId: string, hours = 24) => post<DryRunResult>('rules/dry-run', { rule_id: ruleId, hours });
export const listAlerts = (unacked = false) => get<Wire.RuleAlertList>(`rules/alerts${unacked ? '?unacked=true' : ''}`);
export const ackAlert = (id: string) => post<RuleAlert>(path`rules/alerts/${id}/ack`);

export const DAY_LABEL: Record<string, string> = { mon: trTime('ב׳'), tue: trTime('ג׳'), wed: trTime('ד׳'), thu: trTime('ה׳'), fri: trTime('ו׳'), sat: trTime('ש׳'), sun: trTime('א׳') };
export const SOURCE_LABEL_RULE: Record<string, string> = { alertstream: tr('התראת NVR'), recording: tr('נגזר מהקלטה'), system: tr('מערכת'), ha: tr('חיישן התקן') };
