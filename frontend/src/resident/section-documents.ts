/**
 * DOCUMENTS-APP-2820: the building's documents in the residents' page - what of them is in the page's first load
 * (docs/changes/DOCUMENTS-APP-2820.md). They are a part of home, with no tab of their own: a card when one waits to be read, a row to all of
 * them, and their screens in place of home. The drawing is a part of its own (documents.ts), loaded only once the gate has answered
 * that this person has documents. Nothing of them is saved on the phone.
 */
import type { ResidentDocuments } from './documents';
import { registerHomePart, type SectionCtx } from './registry';

const FEATURE = 'documents';
const FRESH_MS = 60_000;

let part: typeof import('./documents') | null = null;
/** whose page asked last, and when */
let owner = '';
let askedAt = 0;
let later: ReturnType<typeof setTimeout> | undefined;

const here = (ctx: SectionCtx): string => `${ctx.generation}:${ctx.me.device.id}`;

/** The list, asked when home is drawn and the last answer is not fresh; what was shown stays until the answer. */
function ask(ctx: SectionCtx): void {
  const who = here(ctx);
  if (!ctx.online || (owner === who && Date.now() - askedAt < FRESH_MS)) return;
  if (owner !== who) part?.leave(true);
  owner = who;
  askedAt = Date.now();
  void ctx.api.get<ResidentDocuments>(FEATURE).then(async (r) => {
    if (r.ok && r.value.documents.length) part = await import('./documents');
    if (here(ctx) !== owner) return;
    if (!r.ok && r.failure.status !== 404) {
      askedAt = 0; // the next drawing of home asks again, and one comes by itself in a minute
      clearTimeout(later);
      later = setTimeout(() => ctx.rerender(), FRESH_MS);
      return;
    }
    part?.take(who, r.ok ? r.value.documents : []);
    ctx.rerender();
  }).catch(() => { askedAt = 0; });
}

registerHomePart({ id: 'documents-new', order: 6, feature: FEATURE, render: (ctx) => { ask(ctx); return part?.drawCard(ctx) ?? null; } });
registerHomePart({ id: 'documents-all', order: 30, feature: FEATURE, render: (ctx) => part?.drawRow(ctx) ?? null });

/** The documents' own screen while one is open; null: home draws as always. */
export const documentsScreen = (ctx: SectionCtx): Node | null => (ctx.me.features.includes(FEATURE) ? part?.drawScreen(ctx) ?? null : null);

/** Home is no longer drawn, or (`ended`) the person is gone. */
export function leaveDocuments(ended: boolean): void {
  clearTimeout(later);
  if (ended) owner = '';
  part?.leave(ended);
}
