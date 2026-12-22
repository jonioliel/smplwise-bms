import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Turnover, TurnoverPreview, TurnoverUndone } from '../src/api/generated/wire-customer-turnover';

/** CUSTOMER-TURNOVER-2780: the examples and the codes as the server's contract document writes them (its own tests check them against the models). */
const DOC = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/changes/CUSTOMER-TURNOVER-2780.md'), 'utf8').replace(/\r\n/g, '\n');

function example<T>(name: string): T {
  const at = DOC.indexOf(`\`\`\`json ${name}\n`);
  if (at < 0) throw new Error(`the contract has no example ${name}`);
  const from = DOC.indexOf('\n', at) + 1;
  return JSON.parse(DOC.slice(from, DOC.indexOf('\n```', from))) as T;
}
export const previewExample = () => example<TurnoverPreview>('answer:TurnoverPreview');
export const turnoverExample = () => example<Turnover>('answer:Turnover');
export const undoneExample = () => example<TurnoverUndone>('answer:TurnoverUndone');
export const askExample = () => example<Record<string, unknown>>('request:TurnoverIn');
export const saveExample = () => example<Record<string, unknown>>('request:TurnoverSave');

/** The codes in the first column of the table `| \`<name>\` | |`. */
export function codesOf(name: string): string[] {
  const at = DOC.indexOf(`| \`${name}\` | |`);
  if (at < 0) throw new Error(`the contract has no table ${name}`);
  const rows = DOC.slice(at).split('\n').slice(2);
  const end = rows.findIndex((r) => !r.startsWith('|'));
  return rows.slice(0, end).flatMap((r) => [...(r.split('|')[1] ?? '').matchAll(/`([a-z_]+)`/g)].map((m) => m[1] ?? ''));
}
