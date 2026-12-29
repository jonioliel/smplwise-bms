/**
 * CR-INTAKE99 / TENANTINTAKE098-295 (owner answers 143-156): the operator side of the free-text request intake.
 *   GET  tickets/intake/summary                       {open, can, enabled, list}  (never an error for someone who may not handle drafts)
 *   GET  tickets/intake/drafts?state=&limit=&offset=  the queue (urgent first, then oldest)
 *   GET  tickets/intake/drafts/{id}                   one draft with the suggestion, the evidence offsets and possible duplicates
 *   PUT  tickets/intake/drafts/{id}                   {revision, values}
 *   POST tickets/intake/drafts/{id}/approve|merge|reject
 *   GET|PATCH tickets/intake/urgent-types             the kinds of danger that are urgent (system.configure)
 *   GET|POST tickets/intake/known, DELETE tickets/intake/known/{id}?revision=   the managed list of numbers (masked, never the full number)
 * Without a backend (static preview): empty answers.
 */
import { apiBlob, del, get, patch, post, put } from './client';
import type { TicketsIntakeRoutes } from './generated/wire-tickets-intake';
import { isApi } from './session';

export type IntakeUrgency = 'urgent' | 'high' | 'normal' | 'low';
type IntakeConfidence = 'high' | 'medium' | 'low' | 'none';
export type RejectReason = 'not_a_request' | 'duplicate' | 'spam' | 'abusive' | 'out_of_scope' | 'test';

export interface IntakeSummary { open: number; can: boolean; enabled: boolean; list?: boolean }
/** STICKER-DANGER-ASK-2830: the answer to "is a person in danger now?"; over several reports yes wins, then "unanswered". */
export type InDanger = 'yes' | 'no' | 'unanswered';
interface IntakeSticker { name: string; place: string; kind: string; problem: string; /** null: it was not asked (an older server sends nothing) */ in_danger?: InDanger | null }
/** One report of a sticker's draft that carries more than the problem itself. */
export interface IntakeReport { id: string; at: string; details: string; lang: string; phone_masked: string | null; has_photo: boolean; /** the words speak of danger: a trapped person, fire, smoke, gas */ danger?: boolean;
  /** this report's own problem: a serious one may have joined the draft of another when there was no room */ problem?: string; in_danger?: InDanger | null }
export interface IntakeDraftRow {
  id: string; state: 'open' | 'approved' | 'merged' | 'rejected' | 'expired'; revision: number; received_at: string; last_message_at: string;
  message_count: number; urgency: IntakeUrgency; flags: string[]; first_line: string; ticket_id: string | null; reject_reason: RejectReason | null;
  requester: { name: string; org: string; phone_masked: string } | null; department_id: string | null; category_id: string | null;
  /** REPORT-STICKER-2820: where it came from; a sticker's draft names the equipment and counts its reports (an older server sends none of these) */
  channel?: 'whatsapp' | 'sticker'; sticker?: IntakeSticker | null; report_count?: number;
}
/** [start, end, rule id] offsets into the ORIGINAL text of the draft */
export type Evidence = [number, number, string];
interface IntakeSuggestion {
  department_id: string | null;
  category: { value: string | null; confidence: IntakeConfidence; evidence: Evidence[]; candidates: string[] };
  location: { value: string | null; confidence: IntakeConfidence; evidence: Evidence[] };
  place: { text: string; confidence: IntakeConfidence; evidence: Evidence[] };
  urgency: { value: IntakeUrgency; confidence: IntakeConfidence; evidence: Evidence[] };
  title: string; flags: string[];
}
export interface IntakeDraft extends IntakeDraftRow {
  text: string; suggestion: IntakeSuggestion; edited: Partial<Record<IntakeEditKey, string | null>>;
  duplicates: { drafts: string[]; ticket_numbers: number[] };
  reports?: IntakeReport[];
  /** reports of danger past the kept texts: only their number is left */
  danger_more?: number;
  /** how many reports gave each answer, those without words, telephone or photo too */
  danger_answers?: Record<InDanger, number> | null;
}
export type IntakeEditKey = 'department_id' | 'category_id' | 'priority_key' | 'location_id' | 'place_other' | 'title' | 'description';
export interface KnownNumber { id: string; display_name: string; org: string; phone_masked: string; lang: string; active: boolean; revision: number; created_at: string }

type UrgentTypes = TicketsIntakeRoutes['GET /api/v1/tickets/intake/urgent-types'];
/** DANGER-SETTINGS-2820: a kind of danger. `on`: a request about it is urgent. `life`: turning it off has to be confirmed. */
export type UrgentType = UrgentTypes['types'][number];

const T = 'tickets/intake';
const enc = encodeURIComponent;
/** INTAKE-SAVE-LIMIT-2850: how long an edit or a decision waits for its answer, and the read that then says what became of it. */
const SAVE = { timeoutMs: 20_000 };
const READ_BACK = { timeoutMs: 10_000 };
const EMPTY_SUMMARY: IntakeSummary = { open: 0, can: false, enabled: false };

export const intakeApi = {
  summary: (): Promise<IntakeSummary> => (isApi() ? get<IntakeSummary>(`${T}/summary`) : Promise.resolve(EMPTY_SUMMARY)),
  drafts: (offset = 0, limit = 5): Promise<{ drafts: IntakeDraftRow[]; total: number; enabled: boolean }> =>
    (isApi() ? get(`${T}/drafts?state=open&limit=${limit}&offset=${offset}`) : Promise.resolve({ drafts: [], total: 0, enabled: false })),
  draft: (id: string): Promise<IntakeDraft> => get(`${T}/drafts/${enc(id)}`),
  /** null: it could not be read */
  readBack: (id: string): Promise<IntakeDraft | null> => get<IntakeDraft>(`${T}/drafts/${enc(id)}`, READ_BACK).catch(() => null),
  edit: (d: { id: string; revision: number }, values: Partial<Record<IntakeEditKey, string | null>>): Promise<IntakeDraft> =>
    put(`${T}/drafts/${enc(d.id)}`, { revision: d.revision, values }, SAVE),
  approve: (d: { id: string; revision: number }): Promise<{ ticket_id: string; number: number; reply_queued: boolean }> =>
    post(`${T}/drafts/${enc(d.id)}/approve`, { revision: d.revision }, SAVE),
  merge: (d: { id: string; revision: number }, number: number): Promise<{ ticket_id: string }> =>
    post(`${T}/drafts/${enc(d.id)}/merge`, { revision: d.revision, number }, SAVE),
  reject: (d: { id: string; revision: number }, reason: RejectReason, block: boolean): Promise<{ ok: boolean; blocked: boolean }> =>
    post(`${T}/drafts/${enc(d.id)}/reject`, { revision: d.revision, reason, block }, SAVE),
  /** The photo of a report, as an image of the page's own (never an address in the page). */
  photo: async (draftId: string, reportId: string): Promise<Blob> => (await apiBlob(`${T}/drafts/${enc(draftId)}/photos/${enc(reportId)}`)).blob,
  known: (): Promise<{ known: KnownNumber[] }> => (isApi() ? get(`${T}/known`) : Promise.resolve({ known: [] })),
  addKnown: (body: { display_name: string; phone: string; org: string }): Promise<KnownNumber> => post(`${T}/known`, body),
  urgentTypes: (): Promise<UrgentTypes> => (isApi() ? get(`${T}/urgent-types`) : Promise.resolve({ types: [] })),
  saveUrgentTypes: (changes: Record<string, boolean>, was: Record<string, boolean>, confirm_life: boolean): Promise<UrgentTypes> =>
    patch(`${T}/urgent-types`, { changes, was, confirm_life }),
  removeKnown: (k: KnownNumber): Promise<void> => del(`${T}/known/${enc(k.id)}?revision=${k.revision}`),
};
