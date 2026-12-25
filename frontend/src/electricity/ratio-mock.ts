import { ApiError } from '../api/client';
import type { Meter, RatioLog } from '../api/electricity-meters';
import type { EnergyRatioChange, EnergyRatioSaved } from '../api/generated/wire-consumption';
import { fmtDate } from './format';
import { tr } from '../i18n/msg/electricity';

/**
 * METERS-RATIO-2790: the demo's transformer ratio (no backend). Every month before the running one is billed, the meter uses the same every day, and a
 * correction is kept until the page is reloaded.
 */
const kept = new Map<string, EnergyRatioChange[]>();
const day = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const r1 = (v: number): number => Math.round(v * 10) / 10;
const monthOf = (iso: string): string => iso.slice(0, 7);
const lastDay = (ym: string): string => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).toISOString().slice(0, 10);

function billOf(m: Meter, ym: string): RatioLog['bills'][number] {
  return { id: `demo-${ym}`, number: `${ym.slice(0, 4)}-${String(Number(ym.slice(5, 7)) + 30).padStart(4, '0')}`, account_name: m.accounts[0] ?? m.name, from: `${ym}-01`, to: lastDay(ym) };
}
const monthBefore = (now: string): string => new Date(day(`${monthOf(now)}-01`) - 86_400_000).toISOString().slice(0, 7);

export function demoRatioLog(m: Meter, now: string): RatioLog {
  const billed = m.accounts.length > 0;
  return { ratio: m.ratio ?? 1, included: false, first_date: billed ? `${monthOf(now)}-01` : '2025-03-12', first_from: null, bills: billed ? [billOf(m, monthBefore(now))] : [], changes: [...(kept.get(m.id) ?? [])], stays: null };
}

export function demoCorrectRatio(m: Meter, body: { ratio: number; effective_date: string; note?: string }, dry: boolean, now: string): EnergyRatioSaved {
  const log = demoRatioLog(m, now);
  if (body.effective_date < log.first_date) {
    const bill = log.bills.length ? billOf(m, monthOf(body.effective_date)) : null;
    const first = fmtDate(log.first_date);
    throw new ApiError(409, {
      code: bill ? 'ratio_billed' : 'ratio_before_counter', retryable: false, correlation_id: 'demo', details: { fields: ['effective_date'], first_date: log.first_date },
      user_message: bill
        ? tr('החשבון {number} של {account} ({start} - {end}) כבר הופק. אפשר לתקן את יחס השנאי מ-{first} והלאה.', { number: bill.number ?? '', account: bill.account_name, start: fmtDate(bill.from), end: fmtDate(bill.to), first })
        : tr('המונה הנוכחי נספר מ-{day}. אפשר לתקן מהתאריך הזה והלאה.', { day: first }),
    });
  }
  const before = m.ratio ?? 1;
  const daily = (m.month_kwh ?? 0) / Math.max(1, new Date(now).getUTCDate());
  const months: EnergyRatioSaved['preview']['months'] = [];
  for (let from = body.effective_date; day(from) <= day(now); ) {
    const end = Math.min(day(lastDay(monthOf(from))), day(now));
    const used = daily * ((end - day(from)) / 86_400_000 + 1);
    months.push({ month: monthOf(from), before_kwh: r1(used), after_kwh: r1((used * body.ratio) / before) });
    from = new Date(day(lastDay(monthOf(from))) + 86_400_000).toISOString().slice(0, 10);
  }
  const sum = (k: 'before_kwh' | 'after_kwh') => r1(months.reduce((s, x) => s + x[k], 0));
  const reading = m.reading_kwh ?? 0;
  const face = Math.round((reading / before) * 1000) / 1000;
  const limit = (r: number) => Math.max(100, Math.ceil((r * 3.45) / 10) * 10);
  const preview: EnergyRatioSaved['preview'] = {
    ratio: body.ratio, ratio_before: before, effective_date: body.effective_date, starts_at: null, until: now, before_kwh: sum('before_kwh'), after_kwh: sum('after_kwh'),
    added_kwh: r1(sum('after_kwh') - sum('before_kwh')), months, reading: { face_kwh: face, before_kwh: reading, after_kwh: r1(face * body.ratio) },
    max_kw_before: limit(before), max_kw: Math.max(limit(before), limit(body.ratio)), drafts: m.accounts.length ? 1 : 0,
    estimated: false, calibration: null,
  };
  if (dry) return { dry_run: true, preview };
  const list = (kept.get(m.id) ?? []).map((c) => (!c.voided_at && c.effective_date >= body.effective_date ? { ...c, voided_at: now } : c));
  kept.set(m.id, [{ id: `r${list.length + 1}`, effective_date: body.effective_date, starts_at: null, ratio: body.ratio, ratio_before: before, note: body.note ?? null, created_at: now, created_by_name: null, voided_at: null }, ...list]);
  Object.assign(m, { ratio: body.ratio, reading_kwh: preview.reading?.after_kwh, month_kwh: r1((m.month_kwh ?? 0) + preview.added_kwh), revision: m.revision + 1 });
  return { dry_run: false, preview, drafts: { recomputed: preview.drafts, failed: [] } };
}
