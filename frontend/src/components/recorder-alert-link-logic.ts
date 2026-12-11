// RECORDER-ALERT-LINK-2630 (owner): the alert "no events from the recorder" (the health summary item `nvr_push`, the bell's
// `system.health` row of the same name) leads straight to the push-setup steps ("איך מגדירים?", components/recorder-push-help.ts) of
// ITS recorder: the notification centre opens them in place (the server names the recorder in the row's `push_help`), and the health
// tab opens them for the recorder its address names in `push_help=<id>` (the overview's attention item, the notification's own link,
// a web push's "open"). The pure half: no element, no request - tests/unit-recorder-alert-link-2630.spec.ts.

/** The health tab of הגדרות › אבחון. */
export const HEALTH_TAB_HREF = '#/system/diagnostics?tab=health';
/** The address parameter that asks the health tab for the push-setup steps of one recorder (services/health_levels.PUSH_HELP_PARAM). */
export const PUSH_HELP_PARAM = 'push_help';

export interface PushHelpTarget {
  /** The recorder id (e.g. `nvr-1`). */
  id: string;
  /** Its saved name ('' when unknown: the dialog then says what the steps are for). */
  name: string;
}

/** A recorder id as the server writes them; anything else (a hand-edited address) is ignored - it would end in a request path. */
const RECORDER_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;

export function validRecorderId(v: unknown): v is string {
  return typeof v === 'string' && RECORDER_ID.test(v);
}

/** The deep link of the push-setup steps of `recorderId` (the server writes the same: services/health_levels.push_help_link). */
export function pushHelpHref(recorderId: string): string {
  return `${HEALTH_TAB_HREF}&${PUSH_HELP_PARAM}=${encodeURIComponent(recorderId)}`;
}

/** The recorder a health-tab address asks the steps for, or null (none, or not a recorder id). */
export function pushHelpParam(params: URLSearchParams): string | null {
  const v = params.get(PUSH_HELP_PARAM);
  return validRecorderId(v) ? v : null;
}

/** The notification centre: the recorder of a row's push-setup steps (the server's `push_help`, on the `nvr_push` row only), or null. */
export function pushHelpOfNotification(n: { push_help?: { recorder_id: string; name: string } | null }): PushHelpTarget | null {
  const p = n.push_help;
  return p && validRecorderId(p.recorder_id) ? { id: p.recorder_id, name: typeof p.name === 'string' ? p.name : '' } : null;
}

/** The health report's alarm-channel card (`events_ingest` with `meta.push_help`): its recorder, or null (an older server - the dialog
 * then opens for the first recorder, as before). */
export function pushHelpOfCheck(meta: Record<string, unknown>): PushHelpTarget | null {
  return validRecorderId(meta.recorder_id) ? { id: meta.recorder_id, name: typeof meta.recorder_name === 'string' ? meta.recorder_name : '' } : null;
}

/** The overview's attention link of a health summary item: `nvr_push` opens the push-setup steps of its recorder (the health tab when
 * an older server names none); every other item leads to the diagnostics start page, as before. */
export function summaryItemHref(it: { id: string; recorder_id?: string }): string {
  if (it.id !== 'nvr_push') return '#/system/diagnostics';
  return validRecorderId(it.recorder_id) ? pushHelpHref(it.recorder_id) : HEALTH_TAB_HREF;
}
