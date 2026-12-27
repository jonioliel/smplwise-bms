/** LOST-EDITS-REST-B-2830: the settings of the phone app as forms that another administrator may be saving too (components/shared-edit.ts), free of Lit. A field
 * is named as the server names it: one of the policy or of the thresholds has its group before it. */
import type { EditFields } from '../components/shared-edit';
import { PEOPLE_DEFAULTS, valueCheckOf, type PeopleSettings, type PresenceBeacon, type PresenceSettings, type PresenceSite, type PresenceWifiSite, type SensorKey, type ValueCheck } from '../api/presence';

export interface PresenceForm {
  enabled: boolean;
  notice_text: string;
  sensors_allowed: SensorKey[];
  retention_days: number;
  wifi_match_mode: 'phone' | 'server';
  value_check: ValueCheck;
  'required_sensors.enabled': boolean;
  'required_sensors.sensors': SensorKey[];
  'required_sensors.hardware_required': SensorKey[];
  'required_sensors.apply_to_web': boolean;
}
export type PresenceKey = keyof PresenceForm;

export const PRESENCE_FIELDS: EditFields<PresenceForm, PresenceKey> = {
  enabled: { of: ['enabled'] }, notice_text: { of: ['notice_text'] }, sensors_allowed: { of: ['sensors_allowed'], list: true }, retention_days: { of: ['retention_days'] },
  wifi_match_mode: { of: ['wifi_match_mode'] }, value_check: { of: ['value_check'] },
  'required_sensors.enabled': { of: ['required_sensors.enabled'] }, 'required_sensors.sensors': { of: ['required_sensors.sensors'], list: true },
  'required_sensors.hardware_required': { of: ['required_sensors.hardware_required'], list: true }, 'required_sensors.apply_to_web': { of: ['required_sensors.apply_to_web'] },
};

/** The one function that makes the form's value from the settings. */
export const presenceForm = (s: PresenceSettings): PresenceForm => ({
  enabled: s.enabled, notice_text: s.notice_text, sensors_allowed: s.sensors_allowed, retention_days: s.retention_days, wifi_match_mode: s.wifi_match_mode ?? 'phone',
  value_check: valueCheckOf(s.value_check), 'required_sensors.enabled': s.required_sensors.enabled, 'required_sensors.sensors': s.required_sensors.sensors,
  'required_sensors.hardware_required': s.required_sensors.hardware_required ?? [], 'required_sensors.apply_to_web': s.required_sensors.apply_to_web,
});

/** The settings with the draft over them: what the page shows. */
export const withPresenceForm = (s: PresenceSettings, f: PresenceForm): PresenceSettings => ({
  ...s, enabled: f.enabled, notice_text: f.notice_text, sensors_allowed: f.sensors_allowed, retention_days: f.retention_days, wifi_match_mode: f.wifi_match_mode, value_check: f.value_check,
  required_sensors: {
    ...s.required_sensors, enabled: f['required_sensors.enabled'], sensors: f['required_sensors.sensors'], hardware_required: f['required_sensors.hardware_required'],
    apply_to_web: f['required_sensors.apply_to_web'],
  },
});

export type PeopleKey = keyof PeopleSettings;
export const PEOPLE_FIELDS = Object.fromEntries((Object.keys(PEOPLE_DEFAULTS) as PeopleKey[]).map((k) => [k, { of: [k] }])) as unknown as EditFields<PeopleSettings, PeopleKey>;
export const peopleBody = (p: Partial<PeopleSettings>): Record<string, unknown> => Object.fromEntries(Object.entries(p).map(([k, v]) => [`people.${k}`, v]));

export type PlaceList = 'sites' | 'beacons' | 'wifi_sites';
export type PlaceRow = PresenceSite | PresenceBeacon | PresenceWifiSite;
export const placeLists = (s: PresenceSettings | null) => ({ sites: s?.sites ?? [], beacons: s?.beacons ?? [], wifi_sites: s?.wifi_sites ?? [] });
