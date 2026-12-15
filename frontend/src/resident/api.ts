// TENANTS-PAGE-2690 (red-first stub)
import type { AppBridge } from './bridge';
import type { Lang } from './text';
export interface Failure { status: number; code: string; retryAfter: number; attemptsLeft: number | null; limit: number | null; offline: boolean }
export type Result<T> = { ok: true; value: T } | { ok: false; failure: Failure };
export interface BuildingFace { building: string; organization: string; kind: string; lang: string }
export interface MeCard { id: string; name: string; role: string; building: string; unit: string; lang: Lang | string }
export interface Me { device: { id: string; kind: string; label: string; paired_at: string }; cards: MeCard[]; consent: { asked: boolean; answer: 'yes' | 'no' | null }; new_devices: number; features: string[] }
export function failureOf(_s: number, _b: unknown): Failure { throw new Error('not built'); }
export class GateClient {
  constructor(_o: { prefix: string; fetch: typeof fetch; link: () => string | null; bridge?: AppBridge | null; newId?: () => string }) {}
  building(): Promise<Result<BuildingFace>> { throw new Error('not built'); }
  pairStart(_p: string): Promise<Result<{ attempt: string; expires_in: number; resend_in: number }>> { throw new Error('not built'); }
  pairVerify(_a: string, _c: string): Promise<Result<{ device_id: string; state: string; kind: string }>> { throw new Error('not built'); }
  openSession(): Promise<Result<{ session: string; expires_in: number }>> { throw new Error('not built'); }
  me(): Promise<Result<Me>> { throw new Error('not built'); }
  consent(_a: 'yes' | 'no'): Promise<Result<unknown>> { throw new Error('not built'); }
  endDevice(_id: string): Promise<Result<unknown>> { throw new Error('not built'); }
  get(_p: string): Promise<Result<unknown>> { throw new Error('not built'); }
}
