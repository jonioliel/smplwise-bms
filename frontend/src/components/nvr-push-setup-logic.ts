// PROVISION-V2-2590: the pure half of nvr-push-setup (no element, no request): the notes under the push target and the masked url
// path. Node-tested in tests/unit-provision-push-setup-2590.spec.ts.
import type { RecorderPushSetup } from '../api/recorders';
import { tr } from '../i18n/msg/components';

/** One line under the values: what still has to be done before the NVR's pushes reach Arx. */
export interface PushSetupNote {
  code: 'host_missing' | 'host_unfit' | 'path_unfit' | 'port_not_mapped' | 'port_unknown' | 'mode_poll';
  tone: 'warn' | 'info';
  text: string;
}

/** PROVISION-V2-2590: the notes of a push target, worst first. Pure (unit-tested). */
export function pushSetupNotes(v: RecorderPushSetup): PushSetupNote[] {
  const out: PushSetupNote[] = [];
  if (!v.host) out.push({ code: 'host_missing', tone: 'warn', text: tr('כתובת התוסף לא זוהתה. הזינו אותה בהגדרות המתקדמות של החיבור („כתובת התוסף כפי שה־NVR רואה אותה”).') });
  else if (!v.host_fits) out.push({ code: 'host_unfit', tone: 'warn', text: tr('ה־NVR מקבל רק כתובת IPv4 של עד {n} תווים. הזינו את כתובת ה־IPv4 של השרת בהגדרות המתקדמות של החיבור.', { n: v.host_max }) });
  if (!v.path_fits) out.push({ code: 'path_unfit', tone: 'warn', text: tr('הנתיב ארוך מ־{n} תווים ולא ייכנס לשדה של ה־NVR.', { n: v.path_max }) });
  if (v.port_mapping === 'not_mapped') out.push({ code: 'port_not_mapped', tone: 'warn', text: tr('פורט TCP {port} של התוסף אינו ממופה. מפו אותו בהגדרות הרשת של התוסף, ואז הקלידו ב־NVR את הפורט שבחרתם.', { port: v.listen_port }) });
  else if (v.port_mapping === 'unknown') out.push({ code: 'port_unknown', tone: 'info', text: tr('ודאו שפורט TCP {port} ממופה בהגדרות הרשת של התוסף.', { port: v.listen_port }) });
  if (v.event_mode !== 'push') out.push({ code: 'mode_poll', tone: v.push_only ? 'warn' : 'info', text: tr('בחרו בעריכת החיבור „אירועים: דחיפה מהמכשיר”, אחרת Arx לא מקבל את הדחיפות.') });
  return out;
}

/** The url field of the NVR's form: the path with the token; never shown until asked. */
export const maskedPath = (path: string): string => path.replace(/^\/[^/]+\//, '/••••••/');

/** A Provision-ISR recorder whose own API list names no alarm-status read: its alarms arrive only by push (the health card's line). */
export function pushOnly(c: { vendor?: string | null; vendor_details?: Record<string, unknown> | null }): boolean {
  const api = (c.vendor_details as { provision_api?: { events?: string } } | null | undefined)?.provision_api;
  return c.vendor === 'provision_isr' && api?.events === 'push';
}

/** SEC-2590-FIXES (security review 2.59 finding 1): the health card's "alarm intake" row - the server's events section when it reports a
 * fault (a push-only recorder whose push path is silent, in the server's words), else the push-only line. Null: no row. */
export function eventsRow(c: {
  vendor?: string | null;
  vendor_details?: Record<string, unknown> | null;
  events?: { state: 'ok' | 'warn' | 'error' | 'unknown' | 'off'; text?: string } | null;
}): { state: 'ok' | 'warn' | 'error' | 'unknown' | 'off'; text: string | null; pushOnly: boolean } | null {
  const only = pushOnly(c);
  const ev = c.events;
  if (ev && ev.state !== 'ok' && ev.state !== 'off') return { state: ev.state, text: ev.text ?? null, pushOnly: only };
  return only ? { state: 'ok', text: null, pushOnly: true } : null;
}
