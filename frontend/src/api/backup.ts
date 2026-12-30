/**
 * Project backups (T026 / T036): zip files with the project tables and plan files, written before every
 * version upgrade, daily, on request or uploaded; restored in one transaction. Never secrets in the clear, never video.
 * BACKUP-HASH-ENC: the local accounts' password hashes travel only encrypted with a backup password typed at create time
 * (`backup_password`); without one they are left out (`sensitive.state = 'omitted'`).
 */
import { apiUrl, del, get, patch, post, upload } from './client';
import { askOnce } from './ask-once';
import { oneOr } from '../i18n/core';
import { tr } from '../i18n/msg/api-system';
import type { BackupPaymentsLost, BackupRestoreCheck } from './generated/wire-backup';
import type * as Wire from './generated/wire-consumption';

type BackupKind = 'manual' | 'upload' | 'auto-pre-upgrade' | 'auto-daily' | 'auto-pre-restore' | string;

export interface BackupEntry {
  name: string;
  bytes: number;
  created_at: string;
  kind: BackupKind;
  note: string;
  app_version: string | null;
  schema_version: number | null;
  tables: Record<string, number>;
  files: number;
  valid: boolean;
  /** BACKUP-SIZE-2820: the tables only (an upgrade with no room for more): goes back on this machine, where the files are. */
  without_files?: boolean;
  /** BACKUP-HONEST-2820: the measurements that could not be read when it was made (`energy`, `water`); absent from an older server. */
  missing_parts?: string[];
  /** BACKUP-NOT-INCLUDED-2820: what it does not have (i18n/backup-left-out.ts); null when it does not say, absent from an older server. */
  not_included?: string[] | null;
  /** BACKUP-HASH-ENC: `encrypted` (a password brings the local passwords back), `omitted`, `legacy` (older archive, may hold them unencrypted). */
  sensitive?: { state: 'encrypted' | 'omitted' | 'legacy' | 'invalid'; counts?: { password_hashes?: number; settings?: number } } | null;
}

/** BACKUP-SIZE-2820: the last copy that was not made (`without_files`: made of the tables only), until a good one is made after it. */
export interface FailedCopy {
  at: string;
  kind: BackupKind;
  reason: 'no_space' | 'denied' | 'unread' | 'failed';
  without_files?: boolean;
  needed_bytes: number | null;
  free_bytes: number | null;
}

/** RESTORE-SAFE-2820: a restore that did not reach its end. `undone`: everything is as it was before it; else `left` (at most 50 paths) names what is not. */
export interface StoppedRestore {
  at: string;
  archive: string;
  /** The safety copy made before it, still in the list. */
  safety: string | null;
  reason: string;
  undone: boolean;
  left: string[];
  left_count: number;
  /** Some of them are tried again at the next start. A measurement database is not: it goes on taking readings, and its old copy is kept. */
  retry: boolean;
}

interface RestoreResult {
  name: string;
  mode: 'replace' | 'merge';
  scope: 'project' | 'project+access';
  tables: Record<string, number>;
  files: number;
  /** CR-022 review F1: file entries of the backup that were not restored (outside the plan-file allow-list). */
  files_skipped?: number;
  app_version: string | null;
  created_at: string | null;
  sensitive?: { state: 'encrypted' | 'omitted' | 'legacy'; restored: boolean; skipped: string | null; plaintext_ignored: number };
  passwords?: { restored: number; kept_current: number; need_reset: string[]; need_reset_count: number; legacy_plaintext: boolean } | null;
  /** OFFBOX-RESTORE-2300: the pre-restore safety backup (null while `backup.safety_before_local_restore` is off). */
  safety_archive?: { name: string; bytes: number; created_at: string } | null;
  /** CUSTOMERS-2790: what a merge did not add, because today says something else of a place, of an account's days, of a bill or of who is on a
   * customer's card; `residents` - the
   * cards of residents who were erased since (RESTORE-ERASED-2790); `marks` - who does not receive bills any more, after a full restore too. */
  customers_left_out?: LeftOut;
  /** BACKUP-NOT-INCLUDED-2820: what the backup did not have, so it did not come back; null when it does not say. */
  not_included?: string[] | null;
  /** RESTORE-SIGNIN-NOTICE-2870: settings about signing in that did not come back and were never chosen here; null when the backup does not say. */
  sign_in_to_choose?: string[] | null;
  /** RESTORE-KEEPS-REMOVED-2810: addresses of the outgoing mail that left since the backup, and those that wait for an approval. */
  mail_recipients?: { left: number; waiting: number };
  /** ARX-SYSTEM-ADMIN-2860: Arx users who were system administrators in the backup; they wait for an answer on the Arx users tab. */
  held_admins?: number;
  /** BILL-RESTORE-COUNT-2830: what was paid and did not come back. */
  payments_lost?: PaymentsLost;
}

/** Payments of bills and money that went back to customers; the sums are null to whoever may not see the bills. */
export type PaymentsLost = BackupPaymentsLost;

type LeftOut = Partial<Record<'turnovers' | 'customers' | 'holdings' | 'contacts' | 'drafts' | 'accounts' | 'numbers' | 'residents' | 'marks' | 'given_up' | 'payments', number>>;

/** The end of the restore's message: nothing when the merge added everything. */
export function leftOutText(l: LeftOut = {}): string {
  const say = (n: number | undefined, one: string, many: string) => (n ? [oneOr(n, one, many)] : []);
  const list = [...say(l.turnovers, tr('החלפת לקוח אחת'), tr('החלפות לקוח')), ...say(l.customers, tr('לקוח אחד'), tr('לקוחות')),
    ...say(l.holdings, tr('שיוך אחד ליחידה'), tr('שיוכים ליחידה')), ...say(l.contacts, tr('איש קשר אחד של לקוח'), tr('אנשי קשר של לקוח')),
    ...say(l.drafts, tr('טיוטה אחת'), tr('טיוטות')), ...say(l.given_up, tr('החלטה אחת שאין צורך בחשבון'), tr('החלטות שאין צורך בחשבון')), ...say(l.payments, tr('תשלום אחד'), tr('תשלומים'))].join(', ');
  const rest = [...say(l.accounts, tr('חשבון אחד הוחזר מושהה'), tr('חשבונות הוחזרו מושהים')),
    ...say(l.numbers, tr('לקוח אחד הוחזר בלי מספר לקוח, כי המספר ניתן ללקוח אחר'), tr('לקוחות הוחזרו בלי מספר לקוח, כי המספר ניתן ללקוח אחר')),
    ...say(l.residents, tr('כרטיס אחד של דייר שנמחק נשאר בחוץ'), tr('כרטיסים של דיירים שנמחקו נשארו בחוץ')),
    ...say(l.marks, tr('איש קשר אחד הוחזר בלי הסימון ״מקבל חשבונות״'), tr('אנשי קשר הוחזרו בלי הסימון ״מקבל חשבונות״'))];
  return [...(list ? [tr('לא הוחזרו, כי היום רשום אחרת: {list}', { list })] : []), ...rest].map((s) => ` · ${s}`).join('');
}

/** The outgoing mail after a restore: nothing when every address of the backup is among the recipients. */
export function mailLeftText(m: { left: number; waiting: number } = { left: 0, waiting: 0 }): string {
  return [...(m.left ? [oneOr(m.left, tr('כתובת אחת לא חזרה לדואר היוצא, כי הוסרה מאז הגיבוי'), tr('כתובות לא חזרו לדואר היוצא, כי הוסרו מאז הגיבוי'))] : []),
    ...(m.waiting ? [oneOr(m.waiting, tr('כתובת אחת בדואר היוצא מחכה לאישור'), tr('כתובות בדואר היוצא מחכות לאישור'))] : [])].map((s) => ` · ${s}`).join('');
}

/** BACKUP-HONEST-2820: which measurements a backup was made without; '' when it has them all. */
export function missingPartsText(b: Pick<BackupEntry, 'missing_parts'>): string {
  const no = (part: string) => b.missing_parts?.includes(part) === true;
  return no('energy') ? (no('water') ? tr('חסרות מדידות חשמל ומים') : tr('חסרות מדידות חשמל')) : no('water') ? tr('חסרות מדידות מים') : '';
}

/** "2 payments (₪120.00) and one refund (₪20.00)"; '' when nothing is lost. */
function paymentsList(l: PaymentsLost | null | undefined): string {
  const part = (n: number, one: string, many: string, sum: string | null) =>
    n ? [oneOr(n, one, many) + (sum === null ? '' : ` (\u2066${Number(sum).toLocaleString('en-US', { minimumFractionDigits: 2 })}\u00a0₪\u2069)`)] : [];
  return l ? [...part(l.payments, tr('תשלום אחד'), tr('תשלומים'), l.amount), ...part(l.refunds, tr('החזר אחד'), tr('החזרים'), l.refunded)].join(tr(' וגם ')) : '';
}

/** Before a restore: what it deletes, for good. `null`: it could not be counted; `undefined`: nothing is known to be lost. */
export function paymentsWarning(l: PaymentsLost | null | undefined): string {
  if (l === null) return tr('לא הצלחנו לבדוק אם השחזור ימחק תשלומים שנרשמו.');
  const list = paymentsList(l);
  return list && tr('השחזור ימחק {list}. זה נרשם אחרי הגיבוי, או שהחשבון עוד לא הופק בו. כדאי להעתיק את הפרטים לפני השחזור.', { list });
}

/** The end of the restore's message: nothing when every payment stayed. */
export const paymentsLostText = (l?: PaymentsLost): string => {
  const list = paymentsList(l);
  return list && ` · ${tr('נמחקו בשחזור: {list}', { list })}`;
};

/** BACKUP-START-HERE-2830: the last whole backup that was made here, when it misses measurements (what the server compares with). */
export function measuresGap(list: readonly BackupEntry[]): BackupEntry | null {
  const own = list.filter((b) => b.valid && !b.without_files && b.kind !== 'upload');
  const last = own.reduce<BackupEntry | null>((a, b) => (a && a.created_at >= b.created_at ? a : b), null);
  return last?.missing_parts?.length ? last : null;
}

export const KIND_LABEL: Record<string, string> = {
  manual: tr('ידני'),
  upload: tr('הועלה'),
  'auto-pre-upgrade': tr('אוטומטי · לפני עדכון'),
  'auto-daily': tr('אוטומטי · יומי'),
  'auto-pre-restore': tr('אוטומטי · לפני שחזור'),
  // LEGACY-IMPORT-UI-2550 (owner rule = recommendation Q3 a): the project backup written before a legacy import applies
  'auto-pre-legacy-import': tr('אוטומטי · לפני ייבוא מהמערכת הישנה'),
};

export const TABLE_LABEL: Record<string, string> = {
  sites: tr('אתרים'),
  buildings: tr('מבנים'),
  floors: tr('קומות'),
  plan_assets: tr('קבצי תוכנית'),
  plan_versions: tr('גרסאות תוכנית'),
  map_anchors: tr('עוגנים'),
  cameras: tr('מצלמות'),
  spatial_zones: tr('אזורים'),
  settings: tr('הגדרות'),
  users: tr('משתמשים'),
  bindings: tr('הרשאות'),
  groups: tr('קבוצות'),
};

/** `max_upload_bytes`, `failed` (BACKUP-SIZE-2820), `restore_interrupted` (RESTORE-SAFE-2820): absent from an older server - the screen then says nothing about them. */
export const listBackups = () =>
  get<{ backups: BackupEntry[]; policy: Record<string, number>; bytes: number; schema_version: number; max_upload_bytes?: number | null; free_bytes?: number | null; failed?: FailedCopy | null;
    upload_chunk_bytes?: number | null; restore_interrupted?: StoppedRestore | null; not_included?: string[] }>('backups');
/** ONCE-REST-2830: pressed again after a lost answer, it returns the backup that was made. */
export const createBackup = askOnce((body: { note?: string; include_audit?: boolean; include_events?: boolean; backup_password?: string; start_here?: boolean; request_id: string }) => post<BackupEntry>('backups', body));
export const deleteBackup = (name: string) => del(`backups/${encodeURIComponent(name)}`);
/** What a full restore of this backup deletes. Changes nothing. */
export const checkRestore = (name: string) => get<BackupRestoreCheck>(`backups/${encodeURIComponent(name)}/restore-check`);
export const restoreBackup = (name: string, body: { mode: 'replace' | 'merge'; scope: 'project' | 'project+access'; confirm: string; backup_password?: string; skip_sensitive?: boolean;
  safety_backup_password?: string }) =>
  post<RestoreResult>(`backups/${encodeURIComponent(name)}/restore`, body);
export const backupDownloadUrl = (name: string) => apiUrl(`backups/${encodeURIComponent(name)}/download`);
/** One request, up to 200 MB: only for a server that does not take a file in parts (api/backup-upload.ts). */
export function uploadBackup(file: File) {
  const form = new FormData();
  form.append('file', file, file.name);
  return upload<BackupEntry>('backups/upload', form);
}

/**
 * CR-023: the electricity setting `energy.include_history_in_backup` (default off - the readings file can be hundreds of MB).
 * Off: the meter and billing tables, bill PDFs, logos and daily totals are in every backup; on: the full readings file too.
 * Read through `GET /energy/settings` (energy.view); changed with backup.manage. `null` = not readable for this caller (or no
 * electricity module) - the switch is not shown.
 */
export interface MeterBackupSetting {
  on: boolean;
  editable: boolean;
  /** The size of the readings file now (bytes), when the server says. */
  bytes: number | null;
}
const METER_KEY = 'energy.include_history_in_backup';
// the answer of GET / PATCH /energy/settings: the backend's response model (generated, code review 07:F8 step 2); read tolerantly below
type EnergySettingsWire = Wire.EnergySettings;
function meterSetting(w: EnergySettingsWire): MeterBackupSetting | null {
  if (!w?.values || !(METER_KEY in w.values)) return null;
  return { on: w.values[METER_KEY] === true, editable: !!w.editable?.[METER_KEY], bytes: typeof w.storage?.energy_db_bytes === 'number' ? w.storage.energy_db_bytes : null };
}
export async function getMeterBackup(): Promise<MeterBackupSetting | null> {
  try {
    return meterSetting(await get<EnergySettingsWire>('energy/settings'));
  } catch {
    return null; // no energy.view, or a backend without the electricity module: no switch
  }
}
export async function setMeterBackup(on: boolean): Promise<MeterBackupSetting | null> {
  return meterSetting(await patch<EnergySettingsWire>('energy/settings', { [METER_KEY]: on }));
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** BACKUP-SIZE-2820: "200 MB", "1.4 GB" - kept in its own direction, so the unit stays after the number in a Hebrew sentence. */
export function sizeText(n: number): string {
  const [v, unit] = n >= 1024 ** 3 ? [n / 1024 ** 3, 'GB'] : n >= 1024 ** 2 ? [n / 1024 ** 2, 'MB'] : [Math.max(1, n / 1024), 'KB'];
  return `\u2066${unit === 'KB' ? Math.round(v) : Math.round(v * 10) / 10}\u00a0${unit}\u2069`;
}

/** What is missing for a copy, rounded up; null when the server did not say. */
export function missingBytes(f: { needed_bytes?: unknown; free_bytes?: unknown } | null | undefined): number | null {
  return typeof f?.needed_bytes === 'number' && typeof f.free_bytes === 'number' && f.needed_bytes > f.free_bytes ? Math.ceil((f.needed_bytes - f.free_bytes) / 1024 ** 2) * 1024 ** 2 : null;
}
