import { ApiError } from './client';
import { tr } from '../i18n/msg/api-automation';

// SCHEDULE-CREATE-UNKNOWN-2830: a new schedule was sent and no answer says whether it was made - 202 `{status: 'unknown'}` or 504 with
// `outcome: 'unknown'`. A screen then stays as it is and says so: it is neither "saved" nor "failed". The next press is a new request
// (a new client_request_id); the server looks for the lost one first, so it does not make a second schedule.
export interface ScheduleUnknown { status: 'unknown'; op_id: string; message: string }

export function isScheduleUnknown(x: unknown): x is ScheduleUnknown {
  if (x instanceof ApiError) return x.body?.details?.outcome === 'unknown';
  return !!x && typeof x === 'object' && (x as { status?: unknown }).status === 'unknown';
}

export const scheduleUnknownText = (): string => tr('לא ידוע אם התזמון נקבע. כדאי לבדוק ברשימה.');
