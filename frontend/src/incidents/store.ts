/**
 * CR-LIVEEVENT100: the open-incident state the shell draws on every screen (the "אירוע פעיל" pill beside the corner, the red dots on the
 * security icon and on the "אירוע חי" tab). One small read (GET /incidents/summary) every POLL_MS while the module is on and the tab is
 * visible; nothing at all while it is off. Navigation only: the page itself and every route check the permissions.
 */
import { incidentSummary, type IncidentSummary } from '../api/incidents';
import { storedText, storeText } from '../api/safe-storage';
import { deepActive, layerCount } from '../components/modal-stack';
import { applyIncidents } from '../shell/nav';

export const POLL_MS = 15_000;
/** While a jump waits (the operator is busy), how often the station looks again whether it may go. */
export const JUMP_RETRY_MS = 1_000;

let timer = 0;
let running = false;
let current: IncidentSummary = { enabled: false, open: 0, latest_id: null, red_dot: 'active' };
const listeners = new Set<(s: IncidentSummary) => void>();

export function incidentState(): IncidentSummary {
  return current;
}

export function onIncidentState(fn: (s: IncidentSummary) => void): () => void {
  listeners.add(fn);
  fn(current);
  return () => listeners.delete(fn);
}

// ---------------------------------------------------------------- ALARM-PROCEDURE-2660: the station's automatic jump (owner Q3 of the ideas
// page 12.12, recommendation a): a setting of THIS computer, off by default, meant for the control room. When it is on and an incident
// opens that this station has not seen, the station moves to the incident page, where the nearest cameras come up live (the page's own
// camera panel, its permissions and live budget).
// Review M1 / M2 (lead 13.12): the station tracks every open incident it has not seen (GET /incidents/summary `open_ids`), not only the
// newest one, and jumps to the newest unseen one that is still open. Incidents already open when the station loaded (or when the module
// came on) never make it jump. A jump is DEFERRED - never dropped - while the operator is on an incident page, while focus is in a form
// control (an input, a select, a text area, an editable element, a button inside a form), while any sheet, dialog or modal is open, or
// while an intercom call screen is up; it fires when that ends, unless the incident has closed meanwhile. One jump takes the operator to
// the newest; the older unseen ones are then shown by the pill and the list, not jumped to one after the other.

export const STATION_AUTO_OPEN_KEY = 'sw.incidents.station.autoOpen';

export function stationAutoOpen(): boolean {
  return storedText(STATION_AUTO_OPEN_KEY) === '1';
}

export function setStationAutoOpen(on: boolean): void {
  storeText(STATION_AUTO_OPEN_KEY, on ? '1' : '0');
}

/** What the station remembers: every open incident it has seen (`null` = no answer yet since loading or since the module came on), and
 *  the unseen ones still waiting for a jump, newest first. */
export interface JumpState { known: ReadonlySet<string> | null; pending: readonly string[] }
export const JUMP_START: JumpState = { known: null, pending: [] };

/** Pure: one summary answer folded into the state. The first answer only learns what is open; later answers add the new ids to the
 *  pending ones (the station switch on), and a pending incident that is no longer open (closed, or no longer readable) is dropped. */
export function noteSummary(st: JumpState, s: IncidentSummary, stationOn: boolean): JumpState {
  if (!s.enabled) return JUMP_START;
  const open = s.open_ids ?? (s.latest_id ? [s.latest_id] : []);
  if (!st.known) return { known: new Set(open), pending: [] };
  const known = new Set(st.known);
  const fresh = open.filter((id) => !known.has(id));
  for (const id of fresh) known.add(id);
  if (!stationOn) return { known, pending: [] };
  const want = new Set([...st.pending, ...fresh]);
  return { known, pending: open.filter((id) => want.has(id)) };
}

/** Pure: whether the station jumps now, and what stays pending. On the page of a pending incident that one counts as seen; any other
 *  incident page or a busy operator keeps them all pending. A jump goes to the newest and clears the rest. */
export function decideJump(st: JumpState, hash: string, busy: boolean): { to: string | null; state: JumpState } {
  const m = /^#\/investigate\/incidents\/([^/?]+)/.exec(hash);
  const here = m ? safeDecode(m[1]) : null;
  const pending = here ? st.pending.filter((id) => id !== here) : st.pending;
  if (!pending.length || here || busy) return { to: null, state: { ...st, pending } };
  return { to: pending[0], state: { ...st, pending: [] } };
}

function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/** Review M2: whether the focused element (through the shadow roots) is a form control - an input, a select, a text area, an editable
 *  element or a button inside a <form>. Pure on the element given (the unit spec passes fakes). */
export function isFormControl(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea' || tag === 'select') return true;
  if (tag === 'input') return (el as HTMLInputElement).type !== 'hidden';
  if ((el as HTMLElement).isContentEditable) return true;
  if (tag === 'button') {
    for (let n: Node | null = el; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) {
      if ((n as Element).tagName?.toLowerCase() === 'form') return true;
    }
  }
  return false;
}

/** The intercom's incoming-call screen is up (its banner draws `[data-incoming-call]`; the full-screen home call is a modal layer). */
function callScreenUp(): boolean {
  const roots: ParentNode[] = [document];
  for (let i = 0; i < roots.length && i < 400; i += 1) {
    for (const host of roots[i].querySelectorAll('sw-incoming-call')) {
      if (host.shadowRoot?.querySelector('[data-incoming-call]')) return true;
    }
    for (const el of roots[i].querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
  }
  return false;
}

/** The operator is busy: focus in a form control, a sheet / dialog / modal open, or an intercom call screen up. */
function busyNow(): boolean {
  if (typeof document === 'undefined') return false;
  if (isFormControl(deepActive())) return true;
  if (layerCount() > 0 || document.querySelector('dialog[open], [aria-modal="true"]')) return true;
  return callScreenUp();
}

let jump: JumpState = JUMP_START;
let retry = 0;

function tryJump() {
  if (typeof window === 'undefined') return;
  window.clearTimeout(retry);
  if (!jump.pending.length) return;
  if (!stationAutoOpen()) {
    jump = { ...jump, pending: [] };
    return;
  }
  const r = decideJump(jump, window.location.hash, busyNow());
  jump = r.state;
  if (r.to) window.location.hash = `#/investigate/incidents/${encodeURIComponent(r.to)}`;
  else if (jump.pending.length) retry = window.setTimeout(tryJump, JUMP_RETRY_MS);
}

function publish(s: IncidentSummary) {
  current = s;
  applyIncidents(s.enabled, s.open, s.red_dot);
  if (typeof window !== 'undefined') {
    jump = noteSummary(jump, s, stationAutoOpen());
    tryJump();
  }
  listeners.forEach((fn) => fn(s));
}

/** Read the summary now (after an open / close on the page, or when the module was switched in Settings). */
export async function refreshIncidents(): Promise<void> {
  if (!running) return;
  try {
    publish(await incidentSummary());
  } catch {
    /* a failed read keeps the last answer; the next poll tries again */
  }
}

function tick() {
  window.clearTimeout(timer);
  if (!running) return;
  if (document.visibilityState === 'visible') void refreshIncidents();
  timer = window.setTimeout(tick, POLL_MS);
}

/** Start (module on) or stop (module off) the poll. `on` comes from `/me` modules.incidents. */
export function startIncidents(on: boolean): void {
  if (!on) {
    running = false;
    window.clearTimeout(timer);
    window.clearTimeout(retry);
    publish({ enabled: false, open: 0, latest_id: null, open_ids: [], red_dot: current.red_dot });
    return;
  }
  applyIncidents(true, current.open, current.red_dot);
  if (running) return;
  running = true;
  tick();
}
