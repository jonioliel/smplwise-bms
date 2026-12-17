/**
 * TENANTS-MSG-2690: the operator routes of messages to residents (routers/tenants_messages.py). Types are the generated wire types.
 * The preview answers who gets the message and how (never a phone number) with a token; the send carries the same input and that token,
 * so what is sent equals what was shown (a changed audience answers 409 `tenants_preview_changed` with the new preview). The templates'
 * own routes (list / create / delete, routers/tenants_messages.py) have no screen yet: the compose answer carries the templates.
 */
import { get, post, query } from './client';
import type {
  TenantMessageCompose,
  TenantMessageDetail,
  TenantMessageList,
  TenantMessagePreview,
  TenantMessageSent,
  TenantRemindPreview,
} from './generated/wire-tenants-messages';

export type {
  TenantMessage,
  TenantMessageCompose,
  TenantMessageComposeFloor,
  TenantMessageDetail,
  TenantMessageEstimate,
  TenantMessageList,
  TenantMessageNotReached,
  TenantMessagePreview,
  TenantMessageRecipient,
  TenantMessageSent,
  TenantMessageTemplate,
  TenantRemindPreview,
} from './generated/wire-tenants-messages';

/** The audience rule: a ready rule over the building, optionally narrowed to floors / units (the building picture) and roles. */
interface TenantAudienceRule {
  rule: string;
  floors?: string[];
  units?: string[];
  roles?: string[];
}

export interface TenantMessageInput {
  building_id: string;
  audience: TenantAudienceRule;
  title: string;
  body: string;
  urgent: boolean;
  board: boolean;
  whatsapp: boolean;
  publishing?: boolean;
  board_days?: number;
  /** TENANTS-ANSWERS-B-2690 Q21: also on the boards of no building (offered to the management in compose `site_boards`) */
  site_boards?: boolean;
}

const id = (v: string) => encodeURIComponent(v);

export const messagesCompose = (buildingId?: string) => get<TenantMessageCompose>(`tenants/messages/compose${query({ building_id: buildingId })}`);
export const messagePreview = (input: TenantMessageInput) => post<TenantMessagePreview>('tenants/messages/preview', input);
export const sendMessage = (input: TenantMessageInput, token: string, confirm: boolean) =>
  post<TenantMessageSent>('tenants/messages', { ...input, token, confirm });
export const messagesList = (buildingId: string, offset = 0, limit = 8) =>
  get<TenantMessageList>(`tenants/messages${query({ building_id: buildingId, offset, limit })}`);
export const messageDetail = (messageId: string) => get<TenantMessageDetail>(`tenants/messages/${id(messageId)}`);
export const withdrawMessage = (messageId: string, revision: number) => post<TenantMessageDetail>(`tenants/messages/${id(messageId)}/withdraw`, { revision });
export const remindPreview = (messageId: string) => post<TenantRemindPreview>(`tenants/messages/${id(messageId)}/remind/preview`, {});
export const remindMessage = (messageId: string, revision: number, token: string) =>
  post<TenantMessageDetail>(`tenants/messages/${id(messageId)}/remind`, { revision, token });
