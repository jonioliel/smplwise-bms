/**
 * TENANTS-PAY-2690: the calls of the payments screen (routers/tenants_payments.py; design docs/changes/CR-TENANTS-2690.md 8.1, 13).
 * Every route answers the uniform 404 while the module is off, or for a building whose payments this caller does not see.
 */
import { apiBlob, del, get, path, post, query } from '../api/client';
import { dispositionName, saveBlob } from '../api/download';
import type {
  TenantChargeAnswer, TenantChargeDetail, TenantChargeList, TenantChargePreview, TenantChargeUnitAnswer,
} from '../api/generated/wire-tenants-payments';

export const chargesOf = (params: { building_id?: string; state?: 'open' | 'closed' | 'all'; offset?: number; limit?: number }) =>
  get<TenantChargeList>('tenants/charges' + query(params));

export const chargeOf = (chargeId: string, period?: string) =>
  get<TenantChargeDetail>(path`tenants/charges/${chargeId}` + (period ? query({ period }) : ''));

export const createCharge = (body: Record<string, unknown>) => post<TenantChargeAnswer>('tenants/charges', body);

export const markUnit = (chargeId: string, unitId: string, body: Record<string, unknown>) =>
  post<TenantChargeUnitAnswer>(path`tenants/charges/${chargeId}/units/${unitId}/mark`, body);

export const closeCharge = (chargeId: string, revision: number) => post<TenantChargeAnswer>(path`tenants/charges/${chargeId}/close`, { revision });

/** Delete a demand made by mistake (only while nobody paid, reported or was exempted - 409 otherwise). */
export const deleteCharge = (chargeId: string, revision: number) => del(path`tenants/charges/${chargeId}` + query({ revision }));

/** The period as CSV, saved through the browser's own download (the server writes its audit row before the file leaves). */
export async function exportCharge(chargeId: string, period: string, lang: 'he' | 'en'): Promise<void> {
  const r = await apiBlob(path`tenants/charges/${chargeId}/export` + query({ period, lang }));
  saveBlob(r.blob, dispositionName(r.headers.get('Content-Disposition'), `payments-${period}.csv`));
}

/** TENANTS-PAY-BY-SIZE-2730: what a new demand would open - every unit and its amount, or why it has none; nothing is written. */
export const previewCharge = (body: Record<string, unknown>) => post<TenantChargePreview>('tenants/charges/preview', body);
