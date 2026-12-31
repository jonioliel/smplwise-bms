/**
 * ENTRY-SLIM-2860: the part of api/readiness.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./readiness.
 */
import { post } from './client';
import type { ReadinessLevel, DemoState, ReadinessChip } from './readiness';

export const extendDemo = (hours: number) => post<DemoState>('demo/extend', { hours });

export const stopDemo = () => post<DemoState>('demo/stop');

export let CHIP: ReadinessChip | null = null;

export const chipListeners = new Set<() => void>();

export function setReadinessChip(next: { score?: unknown; level?: unknown } | null | undefined): void {
  const score = Number(next?.score);
  const level = next?.level;
  const valid = next != null && Number.isFinite(score) && (level === 'building' || level === 'almost' || level === 'ready');
  const value: ReadinessChip | null = valid ? { score: Math.max(0, Math.min(100, Math.round(score))), level: level as ReadinessLevel } : null;
  if (value?.score === CHIP?.score && value?.level === CHIP?.level) return;
  CHIP = value;
  for (const l of chipListeners) l();
}

/** The time left of a demo, "3:42" (h:mm) or "0:09" under a minute is "0:00"; null once it is over. */
export function demoLeft(expiresAt: string | undefined, now: number): string | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const mins = Math.floor(ms / 60000);
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
}
