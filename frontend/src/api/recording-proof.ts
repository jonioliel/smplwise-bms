/** RECORDING-PROOF-2640: the nightly recording proof - GET /recording-proof (the newest night per camera), POST /recording-proof/check,
 * GET/PUT /recording-proof/settings (system.configure). Names, states and numbers only; the types are the backend's response models
 * (api/generated/wire-recording-proof.ts). The signed monthly certificate is api/recording-certificate.ts (RECORDING-CERT-2650). */
import { get, post, put } from './client';
import type { RecordingProofCheck, RecordingProofResults, RecordingProofSettings, RecordingProofSettingsValues } from './generated/wire-recording-proof';

type ProofValues = RecordingProofSettingsValues;

export const recordingProof = () => get<RecordingProofResults>('recording-proof');
export const checkRecordingProof = () => post<RecordingProofCheck>('recording-proof/check');
export const recordingProofSettings = () => get<RecordingProofSettings>('recording-proof/settings');
export const saveRecordingProofSettings = (body: Partial<ProofValues>) => put<RecordingProofSettings>('recording-proof/settings', body);
