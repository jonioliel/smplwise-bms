/**
 * EVIDENCE-LINK-2680 (docs/changes/EVIDENCE-LINK-2680.md): the sender's side of a temporary evidence link and the administrator's settings,
 * against routers/evidence_links.py. Types are the generated wire types. The access code comes back from `createEvidenceLink` and
 * `newEvidenceCode` only, and is never stored by the page (the card shows it once and forgets it). Nothing here sends a message.
 */
import { get, path, post, put } from './client';
import type { EvidenceLinkCreated, EvidenceLinkDetail, EvidenceLinkList, EvidenceLinkSettings, EvidenceLinkWithdrawn } from './generated/wire-evidence-links';

export type { EvidenceLink, EvidenceLinkCreated, EvidenceLinkDetail, EvidenceLinkEvent, EvidenceLinkFile, EvidenceLinkList, EvidenceLinkSettings } from './generated/wire-evidence-links';

/** What keeps a link from opening outside, in the order an installer fixes it. */
export type EvidenceMissing = EvidenceLinkList['missing'][number];

export const evidenceLinkSettings = () => get<EvidenceLinkSettings>('evidence-links/settings');
export type EvidenceSettingsChange = Partial<{ enabled: boolean; hours: 24 | 72 | 168; downloads: number; max_mb: number }>;
export const saveEvidenceLinkSettings = (change: EvidenceSettingsChange) => put<EvidenceLinkSettings>('evidence-links/settings', change);

export const listEvidenceLinks = (caseId: string) => get<EvidenceLinkList>(path`cases/${caseId}/links`);
export interface NewEvidenceLink {
  recipient: string;
  title: string;
  message: string;
  hours: 24 | 72 | 168;
  downloads: number;
  items: string[];
}
export const createEvidenceLink = (caseId: string, body: NewEvidenceLink) => post<EvidenceLinkCreated>(path`cases/${caseId}/links`, body);
export const evidenceLinkDetail = (caseId: string, linkId: string) => get<EvidenceLinkDetail>(path`cases/${caseId}/links/${linkId}`);
export const newEvidenceCode = (caseId: string, linkId: string) => post<EvidenceLinkCreated>(path`cases/${caseId}/links/${linkId}/code`);
export const withdrawEvidenceLink = (caseId: string, linkId: string) => post<EvidenceLinkWithdrawn>(path`cases/${caseId}/links/${linkId}/withdraw`);
