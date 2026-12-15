// TENANTS-PAGE-2690 (red-first stub)
export interface Place { prefix: string; page: 'app' | 'd'; link: string | null }
export const LINK_RE = /^$/;
export function placeOf(_p: string, _h: string): Place | null { throw new Error('not built'); }
export function linkOf(_h: string): string | null { throw new Error('not built'); }
export function apiBase(_p: string): string { throw new Error('not built'); }
