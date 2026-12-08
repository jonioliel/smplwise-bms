/**
 * WISKEY-PKG-2590: the typed calls and the pure rules of "WisKey versions" (routers/wiskey_package.py). Signed WisKey packages are
 * verified, stored and installed by the server only; the screen words what the server says (system administrator + system.configure).
 */
import { ApiError, get, post, put, upload } from './client';
import type {
  WiskeyPackageFinding, WiskeyPackagePackage, WiskeyPackageRoutes, WiskeyPackageView,
} from './generated/wire-wiskey-package';
import type { WireFit, WireFits } from './wire-fit';

export type PackageView = WiskeyPackageView;
export type PackageRow = WiskeyPackagePackage;
export type PackageFinding = WiskeyPackageFinding;

const BASE = 'wiskey/package';
export const getPackages = () => get<PackageView>(BASE);
export function uploadPackage(file: File): Promise<PackageView> {
  const form = new FormData();
  form.append('file', file, file.name);
  return upload<PackageView>(`${BASE}/upload`, form);
}
export const installPackage = (version: string, allowDowngrade = false) =>
  post<PackageView>(`${BASE}/install`, allowDowngrade ? { version, allow_downgrade: true } : { version });
export const rollbackPackage = () => post<PackageView>(`${BASE}/rollback`);
export const putLabSite = (lab: boolean) => put<PackageView>(`${BASE}/site`, { lab });
export const restartDone = () => post<PackageView>(`${BASE}/restart-done`);

/** What a package row offers: `install`, `downgrade` (only with the explicit approval), or nothing (installed / refused here). */
export function offerOf(p: PackageRow): 'install' | 'downgrade' | 'installed' | 'refused' {
  if (p.installed) return 'installed';
  if (p.refused === 'downgrade') return 'downgrade';
  if (p.refused) return 'refused';
  return 'install';
}

/** The tone of the installed tree's integrity. */
export function integrityTone(integrity: string): 'ok' | 'warn' | 'danger' | 'info' {
  if (integrity === 'match') return 'ok';
  if (integrity === 'modified' || integrity === 'replaced') return 'danger';
  return 'info';
}

/** The error findings of a refusal (from the error envelope's details, or the last result). */
export function findingsOf(source: unknown): PackageFinding[] {
  const raw = source instanceof ApiError ? (source.body.details as { findings?: unknown } | undefined)?.findings : source;
  if (!Array.isArray(raw)) return [];
  return raw.filter((f): f is PackageFinding => !!f && typeof f === 'object' && typeof (f as PackageFinding).code === 'string'
    && (f as PackageFinding).level === 'error');
}

type PackageRefusal = 'forbidden' | 'too_large' | 'conflict' | 'invalid' | 'other';

/** The closed refusals of the routes (never the server's text). */
export function packageRefusal(err: unknown): PackageRefusal {
  if (!(err instanceof ApiError)) return 'other';
  if (err.status === 403) return 'forbidden';
  if (err.status === 413) return 'too_large';
  if (err.status === 409) return 'conflict';
  if (err.status === 422) return 'invalid';
  return 'other';
}

export const refusalCode = (err: unknown): string | null => (err instanceof ApiError ? err.code : null);

/** A size in MB with one decimal (the upload cap, a package). */
export const megabytes = (bytes: number): string => (bytes / (1024 * 1024)).toFixed(1);

/* What the screen reads from these routes, compared at compile time with the backend's answers (./generated/wire-wiskey-package.ts). */
export type WireContract = WireFits<
  [
    WireFit<WiskeyPackageRoutes['GET /api/v1/wiskey/package'], PackageView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/upload'], PackageView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/install'], PackageView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/rollback'], PackageView>,
    WireFit<WiskeyPackageRoutes['PUT /api/v1/wiskey/package/site'], PackageView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/restart-done'], PackageView>,
  ]
>;
