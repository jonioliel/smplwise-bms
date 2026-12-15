// TENANTS-PAGE-2690 (red-first stub)
export interface AppBridge { version(): string; verify(attempt: string, code: string): string; session(): string; forget(): void; update?(): string; installUpdate?(): void }
export interface UpdateOffer { version: string; required: boolean }
export function appBridge(_w: unknown): AppBridge | null { throw new Error('not built'); }
export function updateOfferOf(_b: AppBridge): UpdateOffer | null { throw new Error('not built'); }
export function bridgeAnswer(_raw: string): { status: number; body: Record<string, unknown> } { throw new Error('not built'); }
