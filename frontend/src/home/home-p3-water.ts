// HOME-V3-P3-2432: "מים" - today against a usual day, the week in litres per day, and whether a leak is suspected (the water module's
// own leak detection: GET infra/water/events/summary `open_leaks`). View only: there is no main-valve control in the product, so none is
// drawn; acknowledging a water alert stays where it is today (the alerts and the full interface).
import { html, nothing } from 'lit';
import type { P3 } from './home-p3';
import { diffWords, ils, leakState, num1, plural, vsUsual, weekBars, type LeakState } from './home-p3-logic';
import { gapTicketButton } from './home-gaps'; // HOME-V3-GAPS-2436
import { tr } from '../i18n/msg/home';

// FIX-MH4-2572 (MH4-03): a failed leak read, or meters that do not report, are said as such - never the green "no leak detected"
const LEAK_TONE: Record<LeakState, string> = { leak: 'warn', unknown: 'neutral', partial: 'neutral', ok: 'ok' };
const LEAK_ATTR: Record<LeakState, string> = { leak: 'yes', unknown: 'unknown', partial: 'partial', ok: 'no' };
const leakTitle = (ls: LeakState) => (ls === 'leak' ? tr('חשד לנזילה') : ls === 'unknown' ? tr('לא ידוע כרגע אם יש נזילה') : ls === 'partial' ? tr('לא זוהתה נזילה במונים שמדווחים') : tr('לא זוהתה נזילה'));
function leakText(ls: LeakState, silent: number, read: boolean): string {
  if (ls === 'leak') return tr('המים זורמים ברצף כבר זמן רב, גם כשאף אחד לא משתמש. כדאי לבדוק ברזים ואסלות.');
  if (ls === 'unknown') return read ? tr('המונים לא מדווחים כרגע, ולכן אי אפשר לדעת אם מים זורמים כשלא אמורים. נבדוק שוב בקרוב.') : tr('לא הצלחנו לבדוק נזילות כרגע. נבדוק שוב בקרוב.');
  if (ls === 'partial') return plural(silent, tr('מונה אחד לא מדווח כרגע, ובו אי אפשר לבדוק.'), tr('מונים לא מדווחים כרגע, ובהם אי אפשר לבדוק.'));
  return tr('אנחנו בודקים כל הזמן אם מים זורמים כשלא אמורים.');
}

const usualLine = (w: { pct: string | null; words: string }) => (w.pct ? html`<span class="num">${w.pct}</span> ${w.words}` : w.words);

export function sWater(p: P3) {
  const h = p.h;
  const W = p.water;
  if (!p.has('water') || !W) return p.off(tr('מים'));
  const ic = p.icon;
  const back = html`<a class="hbtn" href=${h.href('energy')}>${ic('bolt')}<span class="bt">${tr('חשמל')}</span></a>`;
  const bars = weekBars(W.week);
  if (W.today == null && !bars.some((b) => b[1] != null)) return html`${h.head(tr('מים'), '', back)}${p.empty('drop', tr('עוד אין נתוני מים'), tr('אחרי יום שימוש ראשון נראה כאן כמה מים הבית צורך.'))}`;
  const today = W.today ?? bars[bars.length - 1][1] ?? 0;
  bars[bars.length - 1][1] = today;
  const d = vsUsual(bars);
  const mx = Math.max(...bars.map((b) => b[1] ?? 0), 1);
  const ls = leakState(W);
  return html`${h.head(html`${tr('היום:')} <span class="num">${ils(today)}</span> ${tr('ליטר')}`, d == null || d === 0 ? tr('כמו ביום רגיל') : usualLine(diffWords(d, tr('מיום רגיל'))), back)}
    <div class="en-body" data-p3-water>
      <section class="tile pane" aria-label="${tr('השבוע')}"><h2>${tr('השבוע, ליטר ליום')}</h2>
        <div class="wbars" dir="rtl">${bars.map(([l, v]) => html`<div class=${'wb' + (v == null ? ' future' : '')}><span class="wv num">${v == null ? '' : ils(v)}</span><i style=${`height:${v == null ? 0 : Math.max(3, (v / mx) * 100)}%`}></i><span class="wbl">${l}</span></div>`)}</div></section>
      <section class="tile pane leak" data-tone=${LEAK_TONE[ls]} aria-label="${tr('נזילות')}" data-p3-leak=${LEAK_ATTR[ls]}><span class="dlg-ic">${ic('drop')}</span><h2>${leakTitle(ls)}</h2>
        <p class="muted">${leakText(ls, W.silent ?? 0, !!W.leakRead)}</p>
        ${W.month != null ? html`<span class="muted">${tr('החודש:')} <span class="num">${num1(W.month / 1000)}</span> ${tr('מ״ק')}</span>` : nothing}${W.leaks ? gapTicketButton(h, 'plumber') : nothing}</section>
    </div>`;
}
