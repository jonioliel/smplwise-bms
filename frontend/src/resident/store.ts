// TENANTS-PAGE-2690 (red-first stub)
export const STORE_KEY = '';
export function emptySaved(): Record<string, unknown> { throw new Error('not built'); }
export class SavedState {
  constructor(_s: unknown) {}
  read(): any { throw new Error('not built'); }
  patch(_p: Record<string, unknown>): void { throw new Error('not built'); }
  forgetPersonal(): void { throw new Error('not built'); }
  readPart(_k: string): unknown { throw new Error('not built'); }
  writePart(_k: string, _v: unknown): void { throw new Error('not built'); }
}
