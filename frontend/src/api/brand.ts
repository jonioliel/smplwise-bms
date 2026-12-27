import { apiResponse, del, get, patch, path, put, upload } from './client';
import { saveBlob } from './download';
import type { BrandView, InstallerPlacement, InstallerScreens, LogoVariant } from '../design/brand-logo';

/** CR-LOGOS295: the facts of one stored logo file (never its bytes). */
export interface BrandFileMeta {
  stamp: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  uploaded_by: string | null;
  uploaded_at: string;
}

export interface BrandFull extends BrandView {
  company: NonNullable<BrandView['company']>;
  files: Record<LogoVariant, BrandFileMeta | null>;
}

/** PUT /brand body: every field optional (the server changes only what is sent). */
export interface BrandPatch {
  company_name?: string;
  company_kind?: string;
  logo_size?: string;
  logo_side?: string;
  company_logo_size?: string;
  dark_mode?: string;
  title_prefix?: string;
  title_mode?: string;
  project_name?: string;
}

export const getBrand = () => get<BrandFull>('brand');
/** Only what the page changed, each field with what it was when the page was opened (LOST-EDITS-REST-B-2830). */
export const changeBrand = (changes: BrandPatch, was: BrandPatch) => patch<BrandFull>('brand', { changes, was });
export function uploadLogo(variant: LogoVariant, file: File): Promise<{ stamp: string; warnings: { code: string; message: string }[]; view: BrandView; files: BrandFull['files'] }> {
  const form = new FormData();
  form.append('file', file, file.name);
  return upload(path`brand/company-logo/${variant}`, form);
}
export const deleteLogo = (variant: LogoVariant) => del(path`brand/company-logo/${variant}`) as unknown as Promise<BrandFull>;

/** WHITELABEL097-295: the installer (white-label) profile of GET /brand/white-label. */
export interface InstallerFull {
  enabled: boolean;
  name: string;
  contact: string;
  accent: string;
  /** LOGO-INSTALLER-2590 */
  placement: InstallerPlacement;
  screens: InstallerScreens;
  logo: Record<LogoVariant, string | null>;
  logo_file: Record<LogoVariant, string | null>;
  files: Record<LogoVariant, BrandFileMeta | null>;
}
interface InstallerPatch {
  enabled?: boolean;
  name?: string;
  contact?: string;
  accent?: string;
  placement?: InstallerPlacement;
  screens?: InstallerScreens;
}
export const getInstaller = () => get<InstallerFull>('brand/white-label');
export const putInstaller = (body: InstallerPatch) => put<InstallerFull>('brand/white-label', body);
export function uploadInstallerLogo(variant: LogoVariant, file: File): Promise<{ stamp: string; warnings: { code: string; message: string }[]; view: InstallerFull }> {
  const form = new FormData();
  form.append('file', file, file.name);
  return upload(path`brand/white-label/logo/${variant}`, form);
}
export const deleteInstallerLogo = (variant: LogoVariant) => del(path`brand/white-label/logo/${variant}`) as unknown as Promise<InstallerFull>;
export function importInstallerPack(file: File): Promise<InstallerFull> {
  const form = new FormData();
  form.append('file', file, file.name);
  return upload('brand/white-label/pack', form);
}
/** The pack as a file download: fetched with the session, handed to the browser as a blob (a refusal surfaces as a thrown error). */
export async function downloadInstallerPack(): Promise<void> {
  const res = await apiResponse('brand/white-label/pack');
  if (!res.ok) throw new Error(`pack ${res.status}`);
  saveBlob(await res.blob(), 'smplwise-brand-pack.zip');
}
