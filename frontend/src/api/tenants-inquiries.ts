/**
 * TENANTS-INBOX-2690: the operator routes of residents' inquiries (routers/tenants_inquiries.py). Types are the generated wire types.
 * The inbox lists only the inquiries this user may see (the server judges each building: `tenants.inbox` for the management,
 * `tenants.inbox.committee` for the committee); "open a service ticket" goes through the tickets module on the server. A photo is read
 * as a blob through the client (the same credentials as every call), never by a bare image address.
 */
import { apiBlob, del, get, patch, post } from './client';
import type {
  TenantInquiryDetail, TenantInquiryPage, TenantInquiryPhotoStorage, TenantInquiryPhotosPurged, TenantInquiryReplies, TenantInquiryReplyAnswer, TenantInquiryReplyDeleted,
} from './generated/wire-tenants-inquiries';

export type {
  TenantInquiry, TenantInquiryActions, TenantInquiryCounts, TenantInquiryDetail, TenantInquiryMessage, TenantInquiryPage, TenantInquiryPhotoStorage, TenantInquiryReplies,
  TenantInquiryReply, TenantInquiryTicket,
} from './generated/wire-tenants-inquiries';

const id = (v: string) => encodeURIComponent(v);

export type InquiryStateFilter = 'active' | 'new' | 'open' | 'answered' | 'closed';
export interface InboxQuery {
  state?: InquiryStateFilter;
  to?: 'committee' | 'management';
  building_id?: string;
  cursor?: string | null;
  limit?: number;
}

function qs(q: InboxQuery): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const inquiriesPage = (q: InboxQuery = {}) => get<TenantInquiryPage>(`tenants/inquiries${qs(q)}`);
export const inquiryDetail = (inquiryId: string) => get<TenantInquiryDetail>(`tenants/inquiries/${id(inquiryId)}`);
export const replyInquiry = (inquiryId: string, revision: number, text: string, cannedId?: string | null) =>
  post<TenantInquiryDetail>(`tenants/inquiries/${id(inquiryId)}/reply`, { revision, text, ...(cannedId ? { canned_id: cannedId } : {}) });
export const closeInquiry = (inquiryId: string, revision: number) => post<TenantInquiryDetail>(`tenants/inquiries/${id(inquiryId)}/close`, { revision });

interface InquiryTicketBody {
  revision: number;
  department_id: string;
  title: string;
  description?: string;
  category_id?: string | null;
  priority_id?: string | null;
  place_text?: string;
}
export const inquiryToTicket = (inquiryId: string, body: InquiryTicketBody) => post<TenantInquiryDetail>(`tenants/inquiries/${id(inquiryId)}/ticket`, body);

/** A photo of the conversation as an object address for an <img> (the caller revokes it when the picture leaves). */
export async function inquiryPhotoUrl(inquiryId: string, photoId: string): Promise<string> {
  const { blob } = await apiBlob(`tenants/inquiries/${id(inquiryId)}/photos/${id(photoId)}`);
  return URL.createObjectURL(blob);
}

/** The photo storage of inquiries (how full, refusals of the week, what a purge would free) and "free space" (management). */
export const inquiryPhotoStorage = () => get<TenantInquiryPhotoStorage>('tenants/inquiry-photos');
export const purgeInquiryPhotos = (closedDays: number) => post<TenantInquiryPhotosPurged>('tenants/inquiry-photos/purge', { closed_days: closedDays });

export const cannedReplies = () => get<TenantInquiryReplies>('tenants/inquiry-replies');
export const createCannedReply = (body: { title: string; body: string; lang?: 'he' | 'en'; sort_order?: number }) =>
  post<TenantInquiryReplyAnswer>('tenants/inquiry-replies', body);
/** TENANTS-ANSWERS-B-2690 Q45: edit a canned reply - its revision is sent back (a stale one answers 409) and grows by one. */
export const updateCannedReply = (replyId: string, revision: number, body: { title?: string; body?: string }) =>
  patch<TenantInquiryReplyAnswer>(`tenants/inquiry-replies/${id(replyId)}`, { revision, ...body });
export const deleteCannedReply = (replyId: string, revision: number) =>
  del(`tenants/inquiry-replies/${id(replyId)}?revision=${revision}`) as unknown as Promise<TenantInquiryReplyDeleted>;

/** The departments in which this user may open a ticket (the tickets module's own form data; read only when the dialog opens). */
export interface TicketDepartmentChoice {
  id: string;
  name: string;
  can_create: boolean;
  categories: { id: string; name: string }[];
}
export const ticketDepartments = () => get<{ departments: TicketDepartmentChoice[] }>('tickets/meta').then((m) => m.departments.filter((d) => d.can_create));
