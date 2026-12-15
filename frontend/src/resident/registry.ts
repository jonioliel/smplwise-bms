// TENANTS-PAGE-2690 (red-first stub)
import type { Me } from './api';
import type { Words } from './text';
export const MAX_TABS = 0;
export interface Section { id: string; order: number; feature: string | null; label: Words; icon: string; available?(me: Me): boolean; render(ctx: unknown): Node }
export interface HomePart { id: string; order: number; feature: string | null; available?(me: Me): boolean; render(ctx: unknown): Node | null }
export function tabsFor(_m: Me | null, _l?: readonly Section[]): Section[] { throw new Error('not built'); }
export function partsFor(_m: Me | null, _l?: readonly HomePart[]): HomePart[] { throw new Error('not built'); }
export function sections(): Section[] { throw new Error('not built'); }
