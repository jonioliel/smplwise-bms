/**
 * ALARM-STATS-2670: the demo's queue beside the demo incident (no backend: the design / demo mode) - invented names only. Loaded on demand
 * by api/incidents.ts `listIncidents` while the demo's alarm procedure is on; the rows are built there, around the demo incident.
 */
import type { IncidentQueueState, IncidentType, IncidentUrgency } from './incidents';

/** One open incident of the demo's queue: its type, urgency and state, the place it names, its floor, how long it waits, its handler. */
export type DemoQueueRow = [id: string, type: IncidentType, urgency: IncidentUrgency, state: IncidentQueueState, name: string, floor: string, waitS: number, handler: string | null];

/** In the server's order (urgency, nobody handling it, the longest wait); the demo incident itself comes between the two lists. */
export const DEMO_QUEUE_BEFORE: DemoQueueRow[] = [
  ['d10', 'fire', 'high', 'waiting', 'חדר חשמל', 'קומה -1', 74, null],
  ['d11', 'intrusion', 'high', 'seen', 'מחסן צפוני', 'קומת קרקע', 1290, null],
];
export const DEMO_QUEUE_AFTER: DemoQueueRow[] = [
  ['d12', 'door_forced', 'medium', 'handled', 'יציאת חירום 2', 'קומה 1', 2400, 'יוסי לוי'],
  ['d13', 'device_offline', 'low', 'waiting', 'מצלמת גג', 'גג', 7300, null],
];
