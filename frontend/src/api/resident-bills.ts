/**
 * RESIDENT-BILLS-UI-2800 (server: docs/changes/RESIDENT-BILLS-2790.md): what the office sees of the residents' bills - what residents reported as paid, and
 * the bills no resident is shown. Confirming a report is the bill's own "paid" mark, the same as on the bill's page: there is no second way to
 * mark a bill paid. Without a backend (the static demo) the module is off and nothing is called.
 */
import { get, path, post } from './client';
import type { BillReport, BillReports, BillsHiddenList, BillsNewNumber } from './generated/wire-resident-bills';

export type { BillReport, BillsHidden, BillsNewNumber } from './generated/wire-resident-bills';
export type BillKind = BillReport['kind'];

export const billReports = () => get<BillReports>('resident-bills/reports');
export const hiddenBills = () => get<BillsHiddenList>('resident-bills/hidden');
/** The payment did not arrive: the bill stays unpaid, and the resident may report again. Answers with what still waits. */
export const declineReport = (r: BillReport) => post<BillReports>(path`resident-bills/${r.kind}/${r.bill_id}/decline`, {});
/** The payment arrived: the bill's own paid mark, on the day the resident reported it, with all that was left of the bill (BILL-PAID-AMOUNT-2830). `id`: one
 *  press, so an answer that was lost writes nothing twice. A part is written on the page of the bill. */
export const confirmReport = (r: BillReport, at: string, id: string) =>
  post<unknown>(r.kind === 'water' ? path`infra/water/bills/${r.bill_id}/paid` : path`energy/bills/${r.bill_id}/paid`, { at, reference: '', row_version: r.row_version, ...(Number(r.left) > 0 ? { amount: r.left, client_request_id: id } : {}) });

/** RESIDENT-BILLS-PHONE-OK-2800: the bills of the days before a new number on a resident's card; the office's word that it is the same resident, and
 *  taking it back. Each write answers with the state after it. */
export const newNumberOf = (cardId: string) => get<BillsNewNumber>(path`resident-bills/new-number/${cardId}`);
export const confirmNewNumber = (n: BillsNewNumber) => post<BillsNewNumber>(path`resident-bills/new-number/${n.card_id}/confirm`, { revision: n.revision });
export const withdrawNewNumber = (n: BillsNewNumber) => post<BillsNewNumber>(path`resident-bills/new-number/${n.card_id}/withdraw`, { revision: n.revision });
