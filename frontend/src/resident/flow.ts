// TENANTS-PAGE-2690 (red-first stub)
import type { BuildingFace, Failure, Me } from './api';
import type { Key, Lang } from './text';
export function digitsOf(_r: string): string { throw new Error('not built'); }
export function codeReady(_v: string): boolean { throw new Error('not built'); }
export function phoneLooksValid(_r: string): boolean { throw new Error('not built'); }
export function pairRefusal(_f: Failure): { key: Key; vars?: Record<string, number> } { throw new Error('not built'); }
export function exchangeOutcome(_f: Failure | null): string { throw new Error('not built'); }
export function bootPlan(_i: { exchange: string; link: string | null; saved: boolean }): string { throw new Error('not built'); }
export function chooseLang(_s: Lang | null, _m: Me | null, _f: BuildingFace | null, _n: readonly string[]): Lang { throw new Error('not built'); }
