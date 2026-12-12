/**
 * WISKEY-PKG-2590: the typed calls and the pure rules of "WisKey versions" (routers/wiskey_package.py). Signed WisKey packages are
 * verified, stored and installed by the server only; the screen words what the server says (system administrator + system.configure).
 * WISKEY-FEED-2600: the updates source (GET / PUT /wiskey/package/feed, POST .../feed/check, .../feed/download): the server checks the
 * signed index and downloads by itself; the license key is write-only (the answers carry `license_set` and its last 4 characters).
 * WISKEY-ONECLICK-2630: "install the latest" (POST .../feed/install-latest) and the view's `one_click` state, decided by the server. The
 * site's key is a DOWNLOAD key, not a licence: the wire keeps the field name `license`, the screen says "download key".
 * WISKEY-BUNDLE-2631: the view's `bundle` (the WisKey package included in this Arx version, against the installed one) and its automatic
 * switch (PUT .../bundle); installing it is the ordinary POST .../install with its version.
 */
import { ApiError, get, post, put, upload } from './client';
import type {
  WiskeyPackageBundle, WiskeyPackageFeedEntry, WiskeyPackageFeedOneClick, WiskeyPackageFeedView, WiskeyPackageFinding, WiskeyPackagePackage,
  WiskeyPackageRoutes, WiskeyPackageView,
} from './generated/wire-wiskey-package';
import type { WireFit, WireFits } from './wire-fit';

export type PackageView = WiskeyPackageView;
export type PackageRow = WiskeyPackagePackage;
export type PackageFinding = WiskeyPackageFinding;
export type FeedView = WiskeyPackageFeedView;
export type FeedEntry = WiskeyPackageFeedEntry;
export type OneClick = WiskeyPackageFeedOneClick;
export type Bundle = WiskeyPackageBundle;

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
/** WISKEY-BUNDLE-2631: the switch "install the included WisKey automatically" (off by default; at start-up, newer versions only). */
export const putBundleAuto = (autoInstall: boolean) => put<PackageView>(`${BASE}/bundle`, { auto_install: autoInstall });

/** WISKEY-BUNDLE-2631: what the card shows for the included package. `offer` - a valid package newer than the installed one, or WisKey
 * absent (the install line and its button); `blocked` - a valid package that cannot be compared or installed here (a quiet line with the
 * reason); `invalid` - the slot was refused (a quiet foot-note with the finding codes); `quiet` - the same or an older version (only the
 * switch); `none` - this version includes no package (nothing at all). The switch shows only beside a valid package. */
export function bundleOffer(b: Pick<Bundle, 'state' | 'version'> | null | undefined): 'offer' | 'blocked' | 'invalid' | 'quiet' | 'none' {
  if (!b || b.state === 'none') return 'none';
  if (b.state === 'invalid') return 'invalid';
  if (!b.version) return 'none';
  if (b.state === 'included_newer') return 'offer';
  if (b.state === 'included_blocked') return 'blocked';
  if (b.state === 'included_same' || b.state === 'included_older') return 'quiet';
  return 'none';
}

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

// ---------------------------------------------------------------- WISKEY-FEED-2600: the updates source

/** What PUT /wiskey/package/feed takes: only the fields that changed (the license only when one was typed). */
interface FeedChanges {
  url?: string;
  license?: string;
  clear_license?: boolean;
  channel?: 'stable' | 'lab';
  interval_h?: number;
  auto_download?: boolean;
  auto_install?: boolean;
}

export const getFeed = () => get<FeedView>(`${BASE}/feed`);
export const putFeed = (changes: FeedChanges) => put<FeedView>(`${BASE}/feed`, changes);
export const checkFeed = () => post<FeedView>(`${BASE}/feed/check`);
export const downloadFeed = (version: string) => post<FeedView>(`${BASE}/feed/download`, { version });
/** WISKEY-ONECLICK-2630: one click - the server downloads the newest usable package, verifies it and installs it. */
export const installLatest = () => post<FeedView>(`${BASE}/feed/install-latest`);

/** The codes after which the scheduler tries again within the hour (the source did not answer, or answered 5xx). */
const FEED_TRANSIENT = new Set(['feed_offline', 'feed_unavailable', 'download_failed', 'busy']);

/** The tone of the source's state pill: a passing failure is a warning, a refusal (license, signature, package) is danger. */
export function feedTone(v: Pick<FeedView, 'state' | 'last_code'>): 'ok' | 'warn' | 'danger' | 'info' {
  if (v.state === 'ok') return 'ok';
  if (v.state === 'error') return v.last_code && FEED_TRANSIENT.has(v.last_code) ? 'warn' : 'danger';
  return 'info';
}

/** WISKEY-ONECLICK-2630: the tone of the one-click line. Installed-and-current is the only green; a restart that is still needed
 * and a passing failure are warnings; a refusal is danger. */
export function oneClickTone(o: Pick<OneClick, 'state' | 'problem_code'>): 'ok' | 'warn' | 'danger' | 'info' {
  if (o.state === 'up_to_date') return 'ok';
  if (o.state === 'restart_needed' || o.state === 'no_target') return 'warn';
  if (o.state === 'problem') return o.problem_code && FEED_TRANSIENT.has(o.problem_code) ? 'warn' : 'danger';
  return 'info';
}

/** The words key of the one button, or null when the server offers no action now (working, a missing key or address, up to date,
 * waiting for the restart). */
export function oneClickButton(o: Pick<OneClick, 'state' | 'action' | 'target_version'>): 'ocInstall' | 'ocUpdateTo' | 'ocUpdate' | 'ocRetry' | null {
  if (!o.action) return null;
  if (o.state === 'problem') return 'ocRetry';
  if (o.action === 'install') return 'ocInstall';
  return o.target_version ? 'ocUpdateTo' : 'ocUpdate';
}

/** The same address rule as the server (services/wiskey_feed.url_problem): https, a host, no user, query or fragment. */
export function feedUrlOk(raw: string): boolean {
  const s = raw.trim();
  if (!s || s.length > 512 || /\s/.test(s) || [...s].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f)) return false;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return false;
  }
  return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password && !u.search && !u.hash && !s.includes('?') && !s.includes('#');
}

/** The license format the server accepts (an RFC 6750 token, 8-512 characters). */
export const licenseOk = (raw: string): boolean => /^[A-Za-z0-9._~+/=-]{8,512}$/.test(raw);

/** The words key of the stored license's line: the last 4 characters only when the server gives them (a license of 16 or more). */
export function licenseNote(v: Pick<FeedView, 'license_set' | 'license_unreadable' | 'license_last4'>):
  'fLicenseUnreadable' | 'fLicenseSet' | 'fLicenseSetShort' | 'fLicenseUnset' {
  if (v.license_unreadable) return 'fLicenseUnreadable';
  if (!v.license_set) return 'fLicenseUnset';
  return v.license_last4 ? 'fLicenseSet' : 'fLicenseSetShort';
}

/** The packages the source downloaded that wait for the administrator's install click. */
export const readyRows = (packages: PackageView | null): PackageRow[] =>
  (packages?.packages ?? []).filter((p) => p.source === 'feed' && offerOf(p) === 'install');

/** The versions the index offers that are not downloaded yet (a download button), and the ones refused or not for this site. */
export function offeredRows(feed: FeedView): { offered: FeedEntry[]; blocked: FeedEntry[] } {
  const offered = feed.entries.filter((e) => e.status === 'available');
  const blocked = feed.entries.filter((e) => ['rejected', 'too_large', 'wrong_channel', 'needs_newer_arx', 'conflict'].includes(e.status));
  return { offered, blocked };
}

/** The choices of the check interval (hours; 0 = off), the current value kept when it is not one of them. */
export function intervalChoices(current: number): number[] {
  const base = [0, 1, 6, 12, 24, 48, 168];
  return base.includes(current) ? base : [...base, current].sort((a, b) => a - b);
}

/** The change set of the settings form: only what differs from the server's view; a typed license always goes (it is write-only). */
export function feedChanges(v: FeedView, form: { url: string; license: string; channel: 'stable' | 'lab'; interval_h: number;
  auto_download: boolean; auto_install: boolean }): FeedChanges {
  const out: FeedChanges = {};
  if (form.url.trim() !== (v.url_default ? '' : v.url ?? '')) out.url = form.url.trim();  // the built-in address shows as an empty field
  if (form.license) out.license = form.license;
  if (form.channel !== v.channel) out.channel = form.channel;
  if (form.interval_h !== v.interval_h) out.interval_h = form.interval_h;
  if (form.auto_download !== v.auto_download) out.auto_download = form.auto_download;
  if (form.auto_install !== v.auto_install) out.auto_install = form.auto_install;
  return out;
}

/* What the screen reads from these routes, compared at compile time with the backend's answers (./generated/wire-wiskey-package.ts). */
export type WireContract = WireFits<
  [
    WireFit<WiskeyPackageRoutes['GET /api/v1/wiskey/package'], PackageView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/upload'], PackageView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/install'], PackageView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/rollback'], PackageView>,
    WireFit<WiskeyPackageRoutes['PUT /api/v1/wiskey/package/site'], PackageView>,
    WireFit<WiskeyPackageRoutes['PUT /api/v1/wiskey/package/bundle'], PackageView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/restart-done'], PackageView>,
    WireFit<WiskeyPackageRoutes['GET /api/v1/wiskey/package/feed'], FeedView>,
    WireFit<WiskeyPackageRoutes['PUT /api/v1/wiskey/package/feed'], FeedView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/feed/check'], FeedView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/feed/download'], FeedView>,
    WireFit<WiskeyPackageRoutes['POST /api/v1/wiskey/package/feed/install-latest'], FeedView>,
  ]
>;
