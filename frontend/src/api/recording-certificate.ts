/** RECORDING-CERT-2650: the signed monthly recording certificate - GET /recording-proof/certificates (the history, reports.building),
 * GET .../{id} (one certificate), GET .../{id}/pdf (the PDF), POST /recording-proof/certificates (issue now, system.configure),
 * POST .../verify (a code or the QR text) and POST .../verify-file (the PDF itself). The types are the backend's response models
 * (api/generated/wire-recording-proof.ts). */
import { api, apiBlob, get, post } from './client';
import { dispositionName, saveBlob } from './download';
import type { RecordingCertificateDetail, RecordingCertificates, RecordingCertificateVerify } from './generated/wire-recording-proof';

const BASE = 'recording-proof/certificates';

export const recordingCertificates = () => get<RecordingCertificates>(BASE);
export const recordingCertificate = (id: string) => get<RecordingCertificateDetail>(`${BASE}/${encodeURIComponent(id)}`);
export const issueRecordingCertificate = (month: string) => post<RecordingCertificateDetail>(BASE, { month });
export const verifyCertificateCode = (code: string) => post<RecordingCertificateVerify>(`${BASE}/verify`, { code });
export const verifyCertificateQr = (qr: string) => post<RecordingCertificateVerify>(`${BASE}/verify`, { qr });
/** The PDF a customer holds, sent as it is (the server compares its SHA-256 with the files it handed out; nothing is kept). */
export const verifyCertificateFile = (file: Blob) =>
  api<RecordingCertificateVerify>(`${BASE}/verify-file`, { method: 'POST', body: file, headers: { 'Content-Type': 'application/pdf' } });

/** The certificate's PDF through the browser's own download. A failure throws the server's ApiError (403, 404, 503 `pdf_*`). */
export async function downloadRecordingCertificate(id: string, month: string, lang: 'he' | 'en'): Promise<void> {
  const { blob, headers } = await apiBlob(`${BASE}/${encodeURIComponent(id)}/pdf?lang=${lang}`);
  saveBlob(blob, dispositionName(headers.get('Content-Disposition'), `recording-certificate-${month}-${lang}.pdf`));
}
