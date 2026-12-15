/**
 * TEXTS-FLAKES-2660: a count whose number has a markup of its own (`<span class="num">3</span> מועדים`), in the form the count takes: with
 * one, `מועד אחד` / `<span class="num">1</span> date`. The words are the plural the catalogue carries (`tr('מועדים')`).
 */
import { html, type TemplateResult } from 'lit';
import { fill } from './core';

export function countHtml(n: number, words: string, num: (n: number) => TemplateResult = (v) => html`<span class="num">${v}</span>`): TemplateResult {
  const text = fill(`{n} ${words}`, { n });
  return text.startsWith(`${n} `) ? html`${num(n)} ${text.slice(`${n} `.length)}` : html`${text}`;
}
