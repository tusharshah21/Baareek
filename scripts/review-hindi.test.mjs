// The marks here are made up. No real review is read or recorded.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { SENTENCES, textsNow } from './review-hindi.mjs';

const folder = mkdtempSync(join(tmpdir(), 'review-'));
after(() => rmSync(folder, { recursive: true }));
const quote = (cell) => '"' + cell.replaceAll('"', '""') + '"';

/** Every text marked OK, except what `change` says. A row that it makes null is left out. */
function run(change = {}, { header = ['key', 'where it is heard', 'English', 'Hindi', 'OK', 'Correction'], between = ',' } = {}) {
  const sentences = Array.from({ length: SENTENCES }, (_, at) => ['sentence.' + String(at), 'एक, "दो"']);
  const rows = [...textsNow(), ...sentences].flatMap(([key, hindi]) => {
    const row = { hindi, ok: 'OK', correction: '', ...change[key] };
    return change[key] === null ? [] : [[key, '', '', row.hindi, row.ok, row.correction]];
  });
  const path = join(folder, 'review.csv');
  writeFileSync(path, String.fromCharCode(0xfeff) + [header, ...rows].map((row) => row.map(quote).join(between)).join('\r\n') + '\r\n');
  const { stdout, stderr, status } = spawnSync(process.execPath, ['scripts/review-hindi.mjs', path], { encoding: 'utf8' });
  assert.equal(stderr, '');
  return { out: stdout, status };
}

test('passes when every line is OK or corrected, shows the corrections, and records nobody', () => {
  const before = readFileSync('packages/label-core/src/text.ts', 'utf8');
  const { out, status } = run({ 'fixed.gearMinimum': { ok: '', correction: 'त्वचा और आँखें ढकें।' }, 'fixed.expiry': { ok: ' ok ' } });
  assert.equal(status, 0);
  assert.match(out, /1 corrected, 0 left/);
  assert.match(out, /fixed\.gearMinimum\n.*\n +now put in: त्वचा और आँखें ढकें।/);
  assert.match(out, /Nobody was recorded as a reviewer/);
  assert.equal(readFileSync('packages/label-core/src/text.ts', 'utf8'), before);
});

test('lists every line without a clear mark, and stops', () => {
  const { out, status } = run({ 'fixed.emergency': { ok: '' }, 'fixed.distress': { ok: 'not sure' }, 'fixed.mixing': { correction: 'दुकानदार से पूछें।' } });
  assert.equal(status, 1);
  assert.match(out, /3 left/);
  for (const key of ['fixed.emergency', 'fixed.distress', 'fixed.mixing']) assert.match(out, new RegExp(key.replace('.', '\\.') + ':'));
  assert.match(out, /STOPPED/);
});

test('stops when a number was changed, a text is missing, or the app says something else now', () => {
  assert.match(run({ 'fixed.emergency': { ok: '', correction: 'अभी 121 पर फ़ोन करें।' } }).out, /fixed\.emergency: .*number/);
  for (const change of [{ 'fixed.distress': null }, { 'sentence.0': null }, { 'fixed.distress': { hindi: '????' } }]) assert.equal(run(change).status, 1);
});

test('a correction that is in the app already is not asked for again', () => {
  const [[key, hindi]] = textsNow();
  const { out, status } = run({ [key]: { hindi: 'पहले का', ok: '', correction: hindi } });
  assert.equal(status, 0);
  assert.doesNotMatch(out, /now put in/);
});

test('stops at a file that is not there or was saved in another form', () => {
  assert.equal(run({}, { between: ';' }).status, 1);
  assert.equal(spawnSync(process.execPath, ['scripts/review-hindi.mjs', join(folder, 'none.csv')]).status, 1);
});
