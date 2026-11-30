/**
 * WISKEY-VISITS-2407 (card WISKEY-VISITS-2400): the visitor screen's access-control side - typed calls of `/api/v1/access/wiskey-visits/...`
 * (backend routers/access_wiskey_visits.py, services/wiskey_visits.py). The browser never names an access-control command; the server
 * decides every permission and answers every unavailable capability with its reason in Hebrew (`message`).
 */
import { get, post, put } from './client';
import type { AccessWiskeyVisitsRoutes } from './generated/wire-access-wiskey-visits';
import type { WireFit, WireFits } from './wire-fit';

export type VisitCapabilityName = 'visits' | 'templates' | 'push';

// WISKEY-VISITS-ENDED-FILTER-2520: the list's status filter values; `ended` only when the connected system offers it (the server decides)
export type VisitListStatus = 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled' | 'superseded' | 'ended';

export interface VisitCapability {
  available: boolean;
  reason: string | null;
  message: string | null;
  switch?: 'on' | 'off';
  offered?: boolean;
  /** `visits` only: the status filter values the connected system accepts (absent from an older server = no filter). */
  statuses?: string[];
}

export interface VisitsHome {
  capabilities: Record<VisitCapabilityName, VisitCapability>;
  can: { list: boolean; settings: boolean };
}

// WISKEY-R6-2520: `ended` - an Arx record that ended (WisKey rc.19 external rows keep `approved` / `ended`)
export type VisitStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'superseded' | 'ended' | 'unknown';

export interface WiskeyVisit {
  id: string;
  status: VisitStatus;
  reason_code: string | null;
  requested_at: string | null;
  decided_at: string | null;
  display_name: string | null;
  access_category: 'visitor' | 'contractor' | 'unknown';
  valid_from: string | null;
  valid_until: string | null;
  doors: Record<string, number[]>;
  weekly_hours: boolean;
  stale: boolean;
  user_deleted: boolean;
  source: 'arx' | 'wiskey';
  external_ref: string | null;
  revision: number | null;
  origin: 'arx' | 'wiskey';
  arx_invite_id: string | null;
  read_only: true;
}

interface VisitPage {
  state: string;
  last_error: string | null;
  fetched_at: string | null;
  visits: { items: WiskeyVisit[]; total: number; offset: number; next_offset: number | null; revision: number | null } | null;
}

export interface GuestTemplate {
  id: string;
  label: string;
  access_category: 'visitor' | 'contractor' | 'unknown';
  duration_minutes: number | null;
  doors: Record<string, number[]>;
  weekly_hours: boolean;
  updated_at: string | null;
}

interface TemplatesReply {
  state: string;
  last_error: string | null;
  templates: { items: GuestTemplate[]; revision: number | null } | null;
}

export type LinkState = 'never' | 'sending' | 'pushed' | 'refused' | 'not_sent' | 'unknown';

export interface VisitLink {
  invite_id: string;
  state: LinkState;
  pushed_revision: number | null;
  current_revision: number;
  in_sync: boolean;
  pushable: boolean;
  wiskey_visit_id: string | null;
  last_code: string | null;
  attempted_at: string | null;
}

const BASE = '/access/wiskey-visits';

export const getVisitsHome = () => get<VisitsHome>(BASE);
export const getVisits = (params: { status?: VisitListStatus; query?: string; offset?: number; limit?: number } = {}) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
  const s = q.toString();
  return get<VisitPage>(`${BASE}/visits${s ? `?${s}` : ''}`);
};
export const getTemplates = () => get<TemplatesReply>(`${BASE}/templates`);
export const getLinks = () => get<{ links: VisitLink[] }>(`${BASE}/links`);
export const pushInvite = (inviteId: string) => post<{ status: string; link: VisitLink | null }>(`${BASE}/${encodeURIComponent(inviteId)}/push`, { confirmed: true });
export const reconcileInvite = (inviteId: string) =>
  post<{ verdict: 'recorded' | 'absent' | 'undecided'; link: VisitLink | null }>(`${BASE}/${encodeURIComponent(inviteId)}/reconcile`);
export const putVisitsSettings = (push: 'on' | 'off') => put<{ capabilities: VisitsHome['capabilities'] }>(`${BASE}/settings`, { push });

/* WIRE-ACCESS-2580 (review FE2-14): what the screens read from these routes, compared at compile time with the backend's answers
 * (./generated/wire-access-wiskey-visits.ts; api/wire-fit.ts). */
export type WireContract = WireFits<
  [
    WireFit<AccessWiskeyVisitsRoutes['GET /api/v1/access/wiskey-visits'], VisitsHome>,
    WireFit<AccessWiskeyVisitsRoutes['GET /api/v1/access/wiskey-visits/visits'], VisitPage>,
    WireFit<AccessWiskeyVisitsRoutes['GET /api/v1/access/wiskey-visits/templates'], TemplatesReply>,
    WireFit<AccessWiskeyVisitsRoutes['GET /api/v1/access/wiskey-visits/links'], { links: VisitLink[] }>,
    WireFit<AccessWiskeyVisitsRoutes['POST /api/v1/access/wiskey-visits/{invite_id}/push'], { status: string; link: VisitLink | null }>,
    WireFit<AccessWiskeyVisitsRoutes['POST /api/v1/access/wiskey-visits/{invite_id}/reconcile'], { verdict: 'recorded' | 'absent' | 'undecided'; link: VisitLink | null }>,
    WireFit<AccessWiskeyVisitsRoutes['PUT /api/v1/access/wiskey-visits/settings'], { capabilities: VisitsHome['capabilities'] }>,
  ]
>;
