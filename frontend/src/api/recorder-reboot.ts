/** BULK-REBOOT-2631 (owner request 11.12): reboot every camera of one recorder (a server-side job, staggered) and reboot the recorder
 * itself, for Hikvision and Provision-ISR (smplwise_vms/backend/smplwise/routers/recorder_reboot.py). The shapes are the backend's
 * response models, generated into ./generated/wire-recorder-reboot.ts. */
import { get, post } from './client';
import type * as Wire from './generated/wire-recorder-reboot';

export type RecorderRebootState = Wire.RecorderRebootState;
export type BulkRebootJob = Wire.BulkRebootJob;
export type BulkRebootItem = Wire.BulkRebootItem;
export type BulkRebootResult = Wire.BulkRebootItem['result'];
export type RecorderRebootDone = Wire.RecorderRebootDone;

const enc = encodeURIComponent;

export const recorderRebootState = (recorderId: string) => get<RecorderRebootState>(`recorders/${enc(recorderId)}/reboot`);

/** Every camera of the recorder that the caller may reboot; `expected_count` = the count the confirmation showed (a different count
 * now is refused, nothing sent). */
export const startCameraReboot = (recorderId: string, expectedCount: number) =>
  post<BulkRebootJob>(`recorders/${enc(recorderId)}/reboot-cameras`, { confirm: true, expected_count: expectedCount });

export const cameraRebootJob = (recorderId: string, jobId: string) => get<BulkRebootJob>(`recorders/${enc(recorderId)}/reboot-cameras/${enc(jobId)}`);

export const stopCameraReboot = (recorderId: string, jobId: string) => post<BulkRebootJob>(`recorders/${enc(recorderId)}/reboot-cameras/${enc(jobId)}/stop`, {});

/** The typed word RESTART is the second confirmation. */
export const rebootRecorder = (recorderId: string, confirm: string) => post<RecorderRebootDone>(`recorders/${enc(recorderId)}/reboot`, { confirm });
