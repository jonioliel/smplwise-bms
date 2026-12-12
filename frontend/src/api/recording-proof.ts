/** RECORDING-PROOF-2640: the nightly recording proof - GET /recording-proof (the newest night per camera), POST /recording-proof/check,
 * GET/PUT /recording-proof/settings (system.configure), GET /recording-proof/certificate.pdf (reports.building). Names, states and numbers
 * only; the types are the backend's response models (api/generated/wire-recording-proof.ts). */
import { apiBlob, get, post, put } from './client';
import { dispositionName, saveBlob } from './download';
import type { RecordingProofCheck, RecordingProofResults, RecordingProofSettings, RecordingProofSettingsValues } from './generated/wire-recording-proof';

type ProofValues = RecordingProofSettingsValues;

export const recordingProof = () => get<RecordingProofResults>('recording-proof');
export const checkRecordingProof = () => post<RecordingProofCheck>('recording-proof/check');
export const recordingProofSettings = () => get<RecordingProofSettings>('recording-proof/settings');
export const saveRecordingProofSettings = (body: Partial<ProofValues>) => put<RecordingProofSettings>('recording-proof/settings', body);

/** The monthly certificate through the browser's own download. A failure throws the server's ApiError (403, 422, 503 `pdf_*`). */
export async function downloadCertificate(month: string, lang: 'he' | 'en'): Promise<void> {
  const { blob, headers } = await apiBlob(`recording-proof/certificate.pdf?month=${encodeURIComponent(month)}&lang=${lang}`);
  saveBlob(blob, dispositionName(headers.get('Content-Disposition'), `recording-certificate-${month}.pdf`));
}
