/**
 * RESIDENT-BILLS-UI-2800 (server: docs/changes/RESIDENT-BILLS-2790.md): what the office sees of the residents' bills - what residents reported as paid, and
 * the bills no resident is shown. Confirming a report is the bill's own "paid" mark, the same as on the bill's page: there is no second way to
 * mark a bill paid. Without a backend (the static demo) the module is off and nothing is called.
 */
import { get, path, post } from './client';
import type { BillReport, BillReports } from './generated/wire-resident-bills';

export type { BillReport } from './generated/wire-resident-bills';
export type BillKind = BillReport['kind'];
/** Bills of one customer that nobody of his is shown: a meter of the bill has no unit (`no_place`), or stands in a unit that was not his then. */
export interface BillsHidden { kind: BillKind; customer_id: string; customer_number: string; customer_name: string; bills: number; reason: 'no_place' | 'other_unit'; meters: { id: string; name: string }[] }

export const billReports = () => get<BillReports>('resident-bills/reports');
export const hiddenBills = () => get<{ items: BillsHidden[] }>('resident-bills/hidden');
/** The payment did not arrive: the bill stays unpaid, and the resident may report again. Answers with what still waits. */
export const declineReport = (r: BillReport) => post<BillReports>(path`resident-bills/${r.kind}/${r.bill_id}/decline`, {});
/** The payment arrived: the bill's own paid mark, on the day the resident reported it. */
export const confirmReport = (r: BillReport, at: string) =>
  post<unknown>(r.kind === 'water' ? path`infra/water/bills/${r.bill_id}/paid` : path`energy/bills/${r.bill_id}/paid`, { at, reference: '', row_version: r.row_version });
