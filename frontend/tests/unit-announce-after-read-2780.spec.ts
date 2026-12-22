import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { scanSources, scanText } from './helpers/announce-scan';

// TRUE-RESULTS-2780: a new place that says "done" without knowing whether the state was read again. What is looked for, and what is not
// seen, is written at the top of helpers/announce-scan.ts. Node only, no page:
//   npx playwright test -c playwright.unit.config.ts tests/unit-announce-after-read-2780.spec.ts

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
/** `after`: place -> why it may stay. `before`: the places that said "done" first and read later when the check was written. */
const KNOWN = JSON.parse(fs.readFileSync(here('./announce-after-read-known.json'), 'utf8')) as { after: Record<string, string>; before: string[] };

const sample = (method: string, load = 'try { this.rows = await list(); } catch (e) { this.error = String(e); }') => `class Screen {
  private readonly back = new ReadBack(this, () => this.load());
  private async load() { ${load} }
  async save() { ${method} }
}`;
const kinds = (text: string) => scanText(text, 'x.ts').map((p) => `${p.kind} ${p.id}`);

test.describe('what the check finds', () => {
  test('announced after a read that may have failed', () => {
    expect(kinds(sample('await patch(); await this.load(); this.say("saved");'))).toEqual(['after x.ts Screen.save']);
    expect(kinds(sample('await patch(); await this.load(); this.message = "saved";'))).toEqual(['after x.ts Screen.save']);
    expect(kinds(sample('try { await patch(); await Promise.all([this.load(), other()]); this.toaster.show("saved"); } catch (e) { this.say("no"); }'))).toEqual(['after x.ts Screen.save']);
  });
  test('announced first, and only then read', () => {
    expect(kinds(sample('await patch(); this.say("saved"); void this.load();'))).toEqual(['before x.ts Screen.save']);
  });
  test('an arrow-function field too', () => {
    const text = sample('return 1;').replace('async save()', 'private onSaved = async () =>').replace('return 1;', 'await patch(); await this.load(); this.flash("saved");');
    expect(kinds(text)).toEqual(['after x.ts Screen.onSaved']);
  });
});

test.describe('what is right', () => {
  test('announced by ReadBack, with the state that proves it', () => {
    expect(kinds(sample('await patch(); await this.back.confirm(() => (this.message = "saved"), () => this.on);'))).toEqual([]);
  });
  test('a read that hands its failure on, and a read whose answer is looked at', () => {
    expect(kinds(sample('await patch(); await this.load(); this.say("saved");', 'try { this.rows = await list(); } catch (e) { throw e; }'))).toEqual([]);
    expect(kinds(sample('await patch(); if (await this.load()) this.say("saved");'))).toEqual([]);
  });
  test('a read of another path, written after "return this.say(...)"', () => {
    expect(kinds(sample('const r = await patch(); if (!r.on) return this.say("saved"); void this.load();'))).toEqual([]);
    expect(kinds(sample('await patch(); await this.load(); return this.say("saved");'))).toEqual(['after x.ts Screen.save']);
  });
  test('a read alone, a refusal in words, a message that is cleared', () => {
    expect(kinds(sample('await patch(); await this.load();'))).toEqual([]);
    expect(kinds(sample('this.message = ""; try { await patch(); await this.load(); } catch (e) { this.message = "no"; }'))).toEqual([]);
    expect(kinds(sample('const r = await patch(); await this.load(); if (!r) this.say("no", "bad");'))).toEqual([]);
  });
});

test('no new place announces a result beside a read that may have failed', () => {
  test.setTimeout(240_000); // every screen's source is read and parsed
  const found = scanSources(here('../src'));
  expect(found.length, 'the check sees the screens').toBeGreaterThan(20);
  const listed = new Set([...Object.keys(KNOWN.after), ...KNOWN.before]);
  const fresh = found.filter((p) => !(p.kind === 'after' ? p.id in KNOWN.after : listed.has(p.id)));
  const gone = [...listed].filter((id) => !found.some((p) => p.id === id));
  if (gone.length) console.log(`no longer needed in announce-after-read-known.json:\n${gone.join('\n')}`);
  expect(fresh.map((p) => `src/${p.id} (line ${p.line}): ${p.kind === 'after' ? 'says "done" after a read that may have failed' : 'says "done" before it reads again'}`),
    'announce through ReadBack (src/components/read-back.ts): `await this.back.confirm(() => this.say(...), () => <the state asked for>)`, or list the place in tests/announce-after-read-known.json with its reason').toEqual([]);
});

test('every listed place says why', () => {
  for (const [id, why] of Object.entries(KNOWN.after)) expect(why.length, id).toBeGreaterThan(20);
});
